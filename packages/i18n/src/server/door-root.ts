import { defineServer } from "hamur/server"
import { rootStep } from "../runtime/redirect.ts"
import { localeStep } from "./context.ts"

export default defineServer({ middleware: [{ route: "/", handler: rootStep }, localeStep] })
