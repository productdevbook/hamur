import { prefixStorage, useStorage } from "hamur/server"

interface User {
  name: string
  joined: Date
}

interface Schema {
  [key: `user:${string}`]: User
  visits: number
}

export async function demo() {
  const data = useStorage<Schema>("data")
  await data.setItem("user:1", { name: "Ada", joined: new Date() })
  await data.setItem("visits", 1)
  const users = prefixStorage(data, "user")
  return users.getItem("1")
}
