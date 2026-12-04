import { $fetch, defineHandler, getRequestHeader } from "hamur/server"

const SESSION_COOKIE = /^hamur-auth(\.\d+)?=/

export const billing = defineHandler({
  method: "GET",
  async handler(_, { event }) {
    const cookie = (getRequestHeader(event, "cookie") ?? "")
      .split(/;\s*/)
      .filter((pair) => SESSION_COOKIE.test(pair))
      .join("; ")
    return $fetch<{ plan: string }>("https://api.example.com/billing", { headers: cookie ? { cookie } : {} })
  },
})
