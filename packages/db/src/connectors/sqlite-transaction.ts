import type { Connector, ConnectorSession, TransactionSession } from "../runtime/connector.ts"
import { createLock } from "../runtime/lock.ts"

/** One turn includes a whole batch or the check after a failed statement, even for concurrent callers. */
export async function sqliteScope<R>(
  session: ConnectorSession,
  fn: (tx: TransactionSession) => Promise<R>,
  active?: () => boolean,
): Promise<R> {
  const turn = createLock()
  let failed: { error: unknown } | undefined
  // A custom client exposes no transaction flag. A savepoint inside BEGIN IMMEDIATE lives until COMMIT.
  if (!active) await session.exec("SAVEPOINT hamur_scope")
  const check = () => {
    if (failed) throw failed.error
  }
  const statement = <T>(run: () => Promise<T>) =>
    turn(async () => {
      check()
      try {
        return await run()
      } catch (error) {
        if (failed) throw error
        if (active) {
          if (!active()) failed = { error }
        } else {
          try {
            await session.exec("RELEASE SAVEPOINT hamur_scope")
            await session.exec("SAVEPOINT hamur_scope")
          } catch {
            failed = { error }
          }
        }
        throw error
      }
    })

  let result: R
  try {
    result = await fn({
      all: (text, params) => statement(() => session.all(text, params)),
      run: (text, params) => statement(() => session.run(text, params)),
      exec: (text) => statement(() => session.exec(text)),
      savepoint: (batch) =>
        statement(async () => {
          await session.exec("SAVEPOINT hamur_batch")
          try {
            const rows = await batch(session)
            await session.exec("RELEASE SAVEPOINT hamur_batch")
            return rows
          } catch (error) {
            try {
              await session.exec("ROLLBACK TO SAVEPOINT hamur_batch")
              await session.exec("RELEASE SAVEPOINT hamur_batch")
            } catch {
              failed = { error }
            }
            throw error
          }
        }),
    })
  } finally {
    await turn(() => Promise.resolve())
  }
  check()
  return result
}

export function nativeTransaction(session: ConnectorSession, active: () => boolean): Connector["transaction"] {
  return async (fn) => {
    await session.exec("BEGIN IMMEDIATE")
    try {
      const result = await sqliteScope(session, fn, active)
      await session.exec("COMMIT")
      return result
    } catch (error) {
      if (active()) await session.exec("ROLLBACK")
      throw error
    }
  }
}
