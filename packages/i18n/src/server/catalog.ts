import { defineHandler } from "hamur/server"
import { catalogAnswer } from "../runtime/catalog-server.ts"

/** `GET <baseURL>_hamur/i18n/<code>`, the run-time messages of a locale for the browser. */
export const i18nCatalog = defineHandler({
  route: "/_hamur/i18n/:code",
  method: "*",
  raw: true,
  meta: { hidden: true },
  handler: (_, { event }) => catalogAnswer(event),
})
