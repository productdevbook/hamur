import { createAppContext, createHead, createState } from "hamur/adapter"

export const app = createAppContext({
  state: createState({ cart: [] }),
  head: createHead(),
  config: { public: { apiBase: "/api", title: "Shop", theme: { primary: "#0a7" } } },
})

app.hooks.hook("app:created", () => console.log("ready"))
