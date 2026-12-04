export { default } from "./module.ts"
export type { Connection, Database, DatabaseClient, DbConfig, Query, SqlFragment, Transaction } from "./types.ts"

/** Typegen fills it, `HamurDatabases[<connection>] = { dialect, tables, inserts }`; empty until the app has a connection. */
export interface HamurDatabases {}

/** The connection names of the app, `string` while typegen has written none. */
export type DatabaseName = keyof HamurDatabases extends never ? string : keyof HamurDatabases & string

/** `"default"`, or any name when the app has no `default` connection (a preset without a database of its own). */
export type DefaultDatabase = "default" extends DatabaseName ? "default" : DatabaseName

/** The tables migrations created in connection `C`, `string` while typegen has written none. */
export type TableName<C extends DatabaseName = DefaultDatabase> = C extends keyof HamurDatabases
  ? HamurDatabases[C] extends { tables: infer T }
    ? keyof T & string
    : string
  : string

/** The type of table `T` in the connections `C` that have it; `never` when none does. */
type TableOf<T, C> = C extends keyof HamurDatabases
  ? HamurDatabases[C] extends { tables: infer Tables }
    ? T extends keyof Tables
      ? Tables[T]
      : never
    : never
  : never

/** The row of a table, as the migrations leave it: `db.sql<Row<"todos">>`select * from todos``. */
export type Row<T extends TableName<C>, C extends DatabaseName = DefaultDatabase> = [TableOf<T, C>] extends [never]
  ? Record<string, unknown>
  : TableOf<T, C>

/** The insert type of table `T` in the connections `C` that have it; `never` when none does. */
type InsertOf<T, C> = C extends keyof HamurDatabases
  ? HamurDatabases[C] extends { inserts: infer Inserts }
    ? T extends keyof Inserts
      ? Inserts[T]
      : never
    : never
  : never

/** The values `insert into` takes for a table: a nullable column, one with a `DEFAULT` and one the database fills are optional. */
export type Insert<T extends TableName<C>, C extends DatabaseName = DefaultDatabase> = [InsertOf<T, C>] extends [never]
  ? Record<string, unknown>
  : InsertOf<T, C>
