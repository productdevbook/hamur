import { defineServer } from "hamur/server"
import { localeStep } from "./context.ts"

export default defineServer({ middleware: [localeStep] })
