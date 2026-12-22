import { defineHandler, memo } from "hamur/server"

const runs = { user: 0, me: 0, lookup: 0 }

const findUser = memo(async (id: number) => ({ id, lookups: ++runs.lookup }))

export const getUser = defineHandler({
  method: "GET",
  handler() {
    return { name: "ada", runs: ++runs.user }
  },
})

export const getLookups = defineHandler({
  method: "GET",
  async handler() {
    const first = await findUser(1)
    const second = await findUser(1)
    return [first.lookups, second.lookups]
  },
})

export const loadHome = defineHandler({
  method: "GET",
  async handler() {
    const [user, lookups] = await Promise.all([getUser(), getLookups()])
    return { user, lookups }
  },
})

export const getMe = defineHandler({
  route: "/api/me",
  method: "GET",
  raw: true,
  handler() {
    return { hits: ++runs.me }
  },
})
