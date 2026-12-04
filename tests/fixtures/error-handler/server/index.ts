import { defineServer } from "hamur/server"
import { errors, pages } from "./answers.ts"
import { hookLog } from "./hook-log.ts"

export { hello } from "./hello.ts"
export { hookLines } from "./hook-lines.ts"

export default defineServer({ plugins: [hookLog], error: errors, render: pages })
