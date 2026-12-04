import { defineHandler, useStorage } from "hamur/server"

export const countVisit = defineHandler({
  route: "/api/visits",
  method: "POST",
  async handler() {
    const storage = useStorage("data")
    const visits = ((await storage.getItem<number>("visits")) ?? 0) + 1
    await storage.setItem("visits", visits)
    return { visits }
  },
})
