import { definePlugin } from "hamur/app"

const record = (entry: object) => {
  const list: object[] = JSON.parse(sessionStorage.getItem("k49") ?? "[]")
  list.push(entry)
  sessionStorage.setItem("k49", JSON.stringify(list))
}

export default definePlugin((app) => {
  app.hooks.hook("app:chunkError", ({ stage, reload }) => record({ stage, reload }))
  app.hooks.hook("app:error", (error) => record({ error: error.status }))
})
