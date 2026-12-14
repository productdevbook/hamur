import { DiagnosticError } from "hamur/server/internal"
import { HAMUR_E5537 } from "../diagnostics/HAMUR_E5537.ts"
import { withSpan } from "hamur/server"
import type { Database, Dialect, Query, Transaction } from "../types.ts"
import type { Connector, ConnectorSession, ReservedSession, TransactionSession } from "./connector.ts"
import { compile } from "./query.ts"
import { HAMUR_E5526 } from "../diagnostics/HAMUR_E5526.ts"
import { HAMUR_E5536 } from "../diagnostics/HAMUR_E5536.ts"

type Reserve = <R>(fn: (session: ReservedSession) => Promise<R>) => Promise<R>

const reservations = new WeakMap<Database, Reserve>()
const detachers = new WeakMap<Database, <R>(fn: () => Promise<R>) => Promise<R>>()

/**
 * Runs `fn`, which uses `db` the way code outside a transaction does, from inside `db.transaction` too: on a pool the calls
 * take another connection. Where one connection serves the process (SQLite) they would wait for the transaction that waits for
 * them, so that fails with what to do instead.
 */
export function outsideTransaction<R>(db: Database, fn: () => Promise<R>): Promise<R> {
  const detach = detachers.get(db)
  if (!detach) throw new DiagnosticError(HAMUR_E5526, { text: "outsideTransaction takes a Database of @hamur/db" })
  return detach(fn)
}

/** Runs `fn` on one connection of `db` for a migration run; on sqlite under the process lock, so the app's statements wait. */
export function reserveConnection<R>(db: Database, fn: (session: ReservedSession) => Promise<R>): Promise<R> {
  const reserve = reservations.get(db)
  if (!reserve) throw new DiagnosticError(HAMUR_E5526, { text: "reserveConnection takes a Database of @hamur/db" })
  return reserve(fn)
}

type Kind = "all" | "first" | "run"

interface Core {
  readonly name: string
  readonly dialect: Dialect
}

interface QueryInfo {
  core: Core
  kind: Kind
  params: unknown[]
}

interface TransactionState {
  ended: boolean
  /** The first statement of the transaction that failed on postgres. */
  failed?: { error: unknown }
}

interface Store {
  core: Core
  active: boolean
}

interface AsyncStorage<T> {
  getStore(): T | undefined
  run<R>(store: T, fn: () => R): R
}

type Scope = {
  AsyncLocalStorage?: new <T>() => AsyncStorage<T>
  process?: { getBuiltinModule?: (id: string) => { AsyncLocalStorage?: new <T>() => AsyncStorage<T> } | undefined }
}

/** bun, node, and cloudflare with `nodejs_compat`; without one the misuse checks are off. */
function asyncStorage<T>(): AsyncStorage<T> | undefined {
  const scope = globalThis as Scope
  const Storage = scope.AsyncLocalStorage ?? scope.process?.getBuiltinModule?.("node:async_hooks")?.AsyncLocalStorage
  return Storage ? new Storage<T>() : undefined
}

const transactions = asyncStorage<Store>()
const queries = new WeakMap<object, QueryInfo>()

const SYSTEM: Record<Dialect, string> = { sqlite: "sqlite", postgres: "postgresql", mysql: "mysql" }

function createLock(): <T>(fn: () => Promise<T>) => Promise<T> {
  let tail: Promise<unknown> = Promise.resolve()
  return (fn) => {
    const result = tail.then(fn)
    tail = result.then(
      () => {},
      () => {},
    )
    return result
  }
}

class SqlQuery<R> implements Query<R> {
  readonly text: string
  readonly values: Query<R>["values"]
  #start: () => Promise<R>
  #promise?: Promise<R>

  constructor(text: string, values: Query<R>["values"], start: () => Promise<R>) {
    this.text = text
    this.values = values
    this.#start = start
  }

  then<A = R, B = never>(
    onfulfilled?: ((value: R) => A | PromiseLike<A>) | null,
    onrejected?: ((reason: unknown) => B | PromiseLike<B>) | null,
  ): Promise<A | B> {
    this.#promise ??= this.#start()
    return this.#promise.then(onfulfilled, onrejected)
  }
}

/**
 * One connection's `Database`. `open` makes the connector at the first query. On sqlite one connection serves the
 * process, so every statement and transaction runs under one lock.
 */
export function createDatabase(name: string, dialect: Dialect, open: () => Connector | Promise<Connector>): Database {
  const core: Core = { name, dialect }
  const lock = dialect === "sqlite" ? createLock() : undefined
  const serial = <T>(session: Connector, fn: () => Promise<T>): Promise<T> =>
    lock && !session.concurrent ? lock(fn) : fn()
  let connector: Promise<Connector> | undefined
  let closing: Promise<void> | undefined
  let closed = false

  const connection = (): Promise<Connector> => {
    if (closing) return Promise.reject(new DiagnosticError(HAMUR_E5537, { name }))
    connector ??= Promise.resolve()
      .then(open)
      .catch((error: unknown) => {
        connector = undefined
        throw error
      })
    return connector
  }

  const perform = (session: ConnectorSession, kind: Kind | "exec", text: string, params: unknown[]): Promise<unknown> =>
    withSpan(
      `db.query ${name}`,
      async () => {
        if (kind === "exec") return session.exec(text)
        if (kind === "run") return session.run(text, params)
        const rows = await session.all(text, params)
        return kind === "first" ? rows[0] : rows
      },
      { kind: "client", attributes: { "db.system.name": SYSTEM[dialect], "db.query.text": text } },
    )

  const inside = (): boolean => {
    const store = transactions?.getStore()
    return store?.active === true && store.core === core
  }

  const misuse = (method: string): void => {
    if (inside())
      throw new DiagnosticError(HAMUR_E5536, {
        text: `db.${method} was called inside db.transaction; use the tx argument`,
      })
  }

  const outside = async (method: string, kind: Kind | "exec", text: string, params: unknown[]): Promise<unknown> => {
    misuse(method)
    const session = await connection()
    return serial(session, () => {
      if (closed) throw new DiagnosticError(HAMUR_E5537, { name })
      return perform(session, kind, text, params)
    })
  }

  const tagged =
    (
      method: string,
      kind: Kind,
      run: (method: string, kind: Kind, text: string, params: unknown[]) => Promise<unknown>,
      guarded: boolean,
    ) =>
    (strings: TemplateStringsArray, ...values: unknown[]) => {
      if (guarded) misuse(method)
      const { text, values: given, params } = compile(method, name, dialect, strings, values)
      const query = new SqlQuery(text, given, () => run(method, kind, text, params))
      queries.set(query, { core, kind, params })
      return query
    }

  const inBatch = (queryList: readonly Query<unknown>[]): QueryInfo[] =>
    queryList.map((query) => {
      const info = typeof query === "object" && query !== null ? queries.get(query) : undefined
      if (!info)
        throw new DiagnosticError(HAMUR_E5526, {
          text: `batch takes queries of this database ("${name}"), got a value that is not a query`,
        })
      if (info.core !== core)
        throw new DiagnosticError(HAMUR_E5526, {
          text: `batch takes queries of this database ("${name}"), got one of "${info.core.name}"`,
        })
      return info
    })

  const runAll = async (
    session: ConnectorSession,
    queryList: readonly Query<unknown>[],
    infos: QueryInfo[],
  ): Promise<unknown[]> => {
    const results: unknown[] = []
    for (const [index, info] of infos.entries())
      results.push(await perform(session, info.kind, queryList[index]!.text, info.params))
    return results
  }

  const transaction = async <R>(body: (session: TransactionSession) => Promise<R>): Promise<R> => {
    const session = await connection()
    return serial(session, () => {
      if (closed) throw new DiagnosticError(HAMUR_E5537, { name })
      return session.transaction(body)
    })
  }

  /** The connector's own batch, one round trip; one span for it, its texts joined by `; ` as OpenTelemetry names a batch. */
  const ownBatch = async (
    session: Connector & Required<Pick<Connector, "batch">>,
    queryList: readonly Query<unknown>[],
    infos: QueryInfo[],
  ): Promise<unknown[]> => {
    const statements = infos.map((info, index) => ({
      kind: info.kind === "run" ? ("run" as const) : ("all" as const),
      text: queryList[index]!.text,
      params: info.params,
    }))
    const results = await serial(session, () => {
      if (closed) throw new DiagnosticError(HAMUR_E5537, { name })
      return withSpan(`db.query ${name}`, () => session.batch(statements), {
        kind: "client",
        attributes: {
          "db.system.name": SYSTEM[dialect],
          "db.query.text": statements.map((statement) => statement.text).join("; "),
          "db.operation.batch.size": statements.length,
        },
      })
    })
    return results.map((result, index) => (infos[index]!.kind === "first" ? (result as unknown[])[0] : result))
  }

  const scoped = (session: TransactionSession, state: TransactionState): Transaction => {
    const live = (method: string) => {
      if (state.ended)
        throw new DiagnosticError(HAMUR_E5536, {
          text: `tx.${method} was called after its transaction ended; run it inside the transaction function`,
        })
    }
    // A failed statement aborts a postgres transaction, whose COMMIT then rolls back without an error.
    const watched = <T>(work: Promise<T>): Promise<T> =>
      dialect === "postgres"
        ? work.catch((error: unknown) => {
            state.failed ??= { error }
            throw error
          })
        : work
    const run = async (method: string, kind: Kind, text: string, params: unknown[]) => {
      live(method)
      return watched(perform(session, kind, text, params))
    }
    return {
      name,
      dialect,
      sql: tagged("sql", "all", run, false) as Transaction["sql"],
      first: tagged("first", "first", run, false) as Transaction["first"],
      run: tagged("run", "run", run, false) as Transaction["run"],
      async exec(text) {
        live("exec")
        await watched(perform(session, "exec", text, []))
      },
      batch: (async (queryList: readonly Query<unknown>[]) => {
        live("batch")
        const infos = inBatch(queryList)
        return session.savepoint((point) => runAll(point, queryList, infos))
      }) as Transaction["batch"],
    }
  }

  const detach = async <R>(fn: () => Promise<R>): Promise<R> => {
    if (!inside()) return fn()
    if (lock && !(await connection()).concurrent) {
      throw new DiagnosticError(HAMUR_E5536, {
        text: `Database "${name}" has one connection, which db.transaction holds; a storage call on it inside the transaction would wait for the transaction. Use storage before or after the transaction, or mount it on another connection (storage.<mount>.connection)`,
      })
    }
    return transactions!.run({ core, active: false }, fn)
  }

  const reserve: Reserve = async (fn) => {
    const session = await connection()
    return serial(session, () => {
      if (closed) throw new DiagnosticError(HAMUR_E5537, { name })
      return session.reserve(fn)
    })
  }

  const database: Database = {
    name,
    dialect,
    sql: tagged("sql", "all", outside, true) as Database["sql"],
    first: tagged("first", "first", outside, true) as Database["first"],
    run: tagged("run", "run", outside, true) as Database["run"],
    async exec(text) {
      await outside("exec", "exec", text, [])
    },
    batch: (async (queryList: readonly Query<unknown>[]) => {
      misuse("batch")
      const infos = inBatch(queryList)
      const session = await connection()
      if (session.batch) return ownBatch(session as Connector & Required<Pick<Connector, "batch">>, queryList, infos)
      return transaction((inner) => runAll(inner, queryList, infos))
    }) as Database["batch"],
    async transaction(fn) {
      if (inside())
        throw new DiagnosticError(HAMUR_E5536, { text: "transaction cannot be nested; use the tx argument" })
      return transaction(async (session) => {
        const own: Store = { core, active: true }
        const state: TransactionState = { ended: false }
        try {
          const result = await (transactions
            ? transactions.run(own, () => fn(scoped(session, state)))
            : fn(scoped(session, state)))
          if (holdsQuery(result))
            throw new DiagnosticError(HAMUR_E5536, {
              text: "transaction returned a query it did not await; await it inside the transaction function",
            })
          if (state.failed) {
            throw new DiagnosticError(
              HAMUR_E5536,
              {
                text: "transaction was rolled back: a statement in it failed, which aborts a postgres transaction; let the error end the transaction function, or run the statement in tx.batch",
              },
              {
                cause: state.failed.error,
              },
            )
          }
          return result
        } finally {
          own.active = false
          state.ended = true
        }
      })
    },
    close() {
      if (inside())
        return Promise.reject(
          new Error("db.close was called inside db.transaction; close it after the transaction ends"),
        )
      closing ??= (async () => {
        const opened = connector
        const mark = async () => {
          closed = true
        }
        await (lock ? lock(mark) : mark())
        if (opened) await (await opened.catch(() => undefined))?.close()
      })()
      return closing
    },
  }
  reservations.set(database, reserve)
  detachers.set(database, detach)
  return database
}

function holdsQuery(value: unknown): boolean {
  if (typeof value !== "object" || value === null) return false
  return (
    queries.has(value) ||
    (Array.isArray(value) && value.some((item) => typeof item === "object" && item !== null && queries.has(item)))
  )
}
