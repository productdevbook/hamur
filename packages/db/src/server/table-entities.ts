import type { EntityData, EntitySource, EntityTypeName } from "hamur/server"
import { createTableSource } from "hamur/server/internal"
import type { DatabaseName, DefaultDatabase, Row, TableName } from "../index.ts"
import { databases } from "./databases.ts"

type ColumnOf<C extends DatabaseName, Tbl extends TableName<C>> = keyof Row<Tbl, C> & string

/** An entity source that loads from a table, and that `authorizedWhere` turns into SQL. */
export function tableEntities<
  T extends EntityTypeName,
  Tbl extends TableName<C>,
  C extends DatabaseName = DefaultDatabase,
>(options: {
  table: Tbl
  connection?: C
  id?: ColumnOf<C, Tbl>
  attributes: {
    [K in keyof EntityData<T>["attrs"]]:
      | ColumnOf<C, Tbl>
      | { column: ColumnOf<C, Tbl>; entity?: EntityTypeName; boolean?: true }
      | { join: { table: string; key: string; value: string }; entity?: EntityTypeName }
  }
  parents?: { [K in ColumnOf<C, Tbl>]?: EntityTypeName }
  ancestors?: { table: string; id: string; type: string; ancestor: string }
}): EntitySource<T> {
  return createTableSource<T>(options as unknown as Parameters<typeof createTableSource>[0], () =>
    databases.use(options.connection),
  )
}
