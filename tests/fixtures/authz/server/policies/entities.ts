import { defineEntities } from "hamur/server"

export default defineEntities({
  principal: (event) => {
    const id = event.url.searchParams.get("clerk")
    return id === null ? null : { type: "Clerk", id }
  },
  sources: {
    Clerk: (ids) => ids.map((id) => ({ id, attrs: { name: `Clerk ${id}` } })),
    Pallet: () => [],
    Warehouse: () => [],
  },
})
