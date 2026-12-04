import { defineServer } from "hamur/server"
import { allStep } from "../runtime/redirect.ts"
import { localeStep } from "./context.ts"

export default defineServer({ middleware: [allStep, localeStep] })
