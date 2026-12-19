import { bindAs, type Bind, type Dialect } from "./publish.ts"

/**
 * Whether the text of `expression` holds `text`, in any case the database folds, which is every letter's on Postgres and MySQL and ASCII on SQLite.
 * Both sides are folded by the database, and neither is a LIKE pattern, of which D1 takes 50 bytes.
 */
export function contains(bind: Bind, dialect: Dialect, expression: string, text: string): string {
  const find = dialect === "postgres" ? "strpos" : "INSTR"
  return `${find}(LOWER(${expression}), LOWER(${bindAs(bind, dialect, text, "text")})) > 0`
}

/** Whether the text of `expression` starts with `text`, exactly. */
export const startsWith = (bind: Bind, dialect: Dialect, expression: string, text: string): string =>
  `substr(${expression}, 1, ${[...text].length}) = ${bindAs(bind, dialect, text, "text")}`
