import { defineEntities, useStorage } from "hamur/server"

export default defineEntities({
  principal: () => ({ type: "User", id: "ada" }),
  sources: {
    Document: async (ids) => {
      const locked = (await useStorage("k81").getItem("k81:locked")) === true
      return ids.map((id) => ({ id, attrs: { locked } }))
    },
  },
})
