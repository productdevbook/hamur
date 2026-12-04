import { tableEntities } from "@hamur/db/server"
import { authorizedWhere, defineEntities, type HamurEvent } from "hamur/server"

declare module "@hamur/db" {
  interface HamurDatabases {
    default: {
      dialect: "sqlite"
      tables: { pallets: { id: string; owner_id: string; weight: number; warehouse_id: string | null } }
      inserts: { pallets: { id: string; owner_id: string; weight: number; warehouse_id?: string | null } }
    }
  }
}

const labels = { join: { table: "pallet_labels", key: "pallet_id", value: "label" } }

export const entities = defineEntities({
  principal: () => null,
  sources: {
    Pallet: tableEntities({
      table: "pallets",
      attributes: { owner: { column: "owner_id", entity: "Clerk" }, weight: "weight", labels },
      parents: { warehouse_id: "Warehouse" },
    }),
  },
})

export const typos = defineEntities({
  principal: () => null,
  sources: {
    Pallet: tableEntities({
      table: "pallets",
      // @ts-expect-error a column the table does not have
      attributes: { owner: "owner", weight: "weight", labels },
    }),
  },
})

// @ts-expect-error an attribute the schema declares is not mapped
export const missing = tableEntities<"Pallet", "pallets">({ table: "pallets", attributes: { owner: "owner_id" } })

export const unknownTable = tableEntities<"Pallet", "pallets">({
  // @ts-expect-error a table the database does not have
  table: "palets",
  attributes: { owner: "owner_id", weight: "weight", labels },
})

export const unknownAttribute = tableEntities<"Pallet", "pallets">({
  table: "pallets",
  // @ts-expect-error an attribute the schema does not declare
  attributes: { owner: "owner_id", weight: "weight", labels, colour: "id" },
})

export const list = (event: HamurEvent) => authorizedWhere(event, "stack", "Pallet", { alias: "p" })
// @ts-expect-error Warehouse is outside the appliesTo of stack
export const wrongType = (event: HamurEvent) => authorizedWhere(event, "stack", "Warehouse")
