import { definePlugin } from "hamur/app"

export default definePlugin((app) => {
  app.hooks.hook("app:mounted", () => console.log("mounted"))
  return { provide: { hello: (name: string) => `Hello ${name}` } }
})
