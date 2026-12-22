import { defineHandler } from "hamur/server"

export const loadProduct = defineHandler({
  method: "GET",
  handler: () => ({ title: "Lamp" }),
})

export const loadProductGreeting = defineHandler({
  method: "GET",
  handler: (_, { event }) => {
    const user = /(?:^|;\s*)user=([^;]*)/.exec(event.request.headers.get("cookie") ?? "")?.[1] ?? "guest"
    return new Promise<string>((resolve) => setTimeout(() => resolve(`Hello ${user}`), 300))
  },
})
