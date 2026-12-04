import { defineServer } from "hamur/server"
import { localeStep } from "./context.ts"

export { i18nCatalog } from "./catalog.ts"

export default defineServer({ middleware: [localeStep] })
