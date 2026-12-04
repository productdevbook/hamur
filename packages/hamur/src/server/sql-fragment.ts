/** The key `@hamur/db` recognises a fragment by; not `Symbol.for`, so no app can make it. */
export const sqlFragment: unique symbol = Symbol("sqlFragment")

type Dialect = "sqlite" | "postgres" | "mysql"
type Value = string | number | bigint | boolean | null | Date | Uint8Array | readonly Value[]
type Build = (dialect: Dialect, firstIndex: number) => { text: string; values: Value[] }

/** SQL text with its own bound values, which only Hamur makes and `@hamur/db` splices into a tagged query. */
export interface SqlFragment {
  readonly [sqlFragment]: Build
}

const maker = Symbol("createSqlFragment")

class Fragment implements SqlFragment {
  readonly dialect: Dialect | undefined
  readonly #build: Build

  constructor(token: symbol, build: Build, dialect: Dialect | undefined) {
    if (token !== maker) throw new TypeError("a SqlFragment is made by Hamur only")
    this.dialect = dialect
    this.#build = build
    Object.freeze(this)
  }

  [sqlFragment](dialect: Dialect, firstIndex: number): { text: string; values: Value[] } {
    if (!(#build in this)) throw new TypeError("a SqlFragment is made by Hamur only")
    return this.#build(dialect, firstIndex)
  }
}
Object.freeze(Fragment.prototype)

/**
 * A fragment whose text and values `build` writes for the connection's dialect, its postgres placeholders numbered from
 * `firstIndex`; with `dialect`, one that only that dialect takes.
 */
export function createSqlFragment(build: Build, dialect?: Dialect): SqlFragment {
  return new Fragment(maker, build, dialect)
}
