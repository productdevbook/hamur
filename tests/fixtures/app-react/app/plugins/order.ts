import { definePlugin } from "hamur/app"

export default definePlugin((app) => {
  app.state.set("order", ["order"])
  const log = (entry: string) =>
    app.state.set("pages", [...((app.state.get("pages") as string[] | undefined) ?? []), entry])
  app.hooks.hook("app:created", () => log("app:created"))
  app.hooks.hook("page:start", (route) => log(`start:${route.name}`))
  app.hooks.hook("page:finish", (route) => log(`finish:${route.name}`))
  return { provide: { greet: (name: string) => `Hello ${name}` } }
})
