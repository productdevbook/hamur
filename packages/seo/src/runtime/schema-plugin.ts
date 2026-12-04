/// <reference path="../env.d.ts" />
import schema from "#hamur/seo/schema-org"
import { definePlugin } from "hamur/app"
import { createSchemaStore, setSchemaStore, type SchemaPage } from "./schema-store.ts"

const initialPage = (event: { url: URL } | undefined): SchemaPage => {
  const url = event?.url ?? (typeof location === "undefined" ? undefined : new URL(location.href))
  return { pathname: url?.pathname ?? "/", search: url?.search ?? "" }
}

export default definePlugin((app) => {
  const store = createSchemaStore(app, schema, initialPage(app.event))
  setSchemaStore(app, store)
  store.sync()
  if (typeof document === "undefined") return
  const prefix = schema.baseURL.replace(/\/+$/, "")
  app.hooks.hook("page:start", (route) => {
    const url = new URL(route.fullPath, "http://localhost")
    store.setPage({ pathname: `${prefix}${url.pathname}`, search: url.search })
  })
  app.hooks.hook("page:finish", () => store.sync())
})
