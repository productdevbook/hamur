import { defineServer } from "hamur/server"
import { errors, pages } from "./error-answers.ts"

export default defineServer({ error: errors, render: pages })
