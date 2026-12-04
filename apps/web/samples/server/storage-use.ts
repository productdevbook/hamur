import { defineHandler, useStorage } from "hamur/server"

export const user = defineHandler({
  route: "/api/user",
  method: "GET",
  async handler() {
    const kv = useStorage("cache")
    await kv.setItem("user:1", { name: "Ada", joined: new Date() }, { ttl: 60 })
    const user = await kv.getItem<{ name: string; joined: Date }>("user:1")
    const keys = await kv.getKeys("user")
    return { user, keys }
  },
})
