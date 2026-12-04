import { defineMiddleware, handleCors } from "hamur/server"
import type { CorsOptions } from "hamur/server"

const options: CorsOptions = { origin: (origin) => origin.endsWith(".example.com"), headers: ["content-type"] }

export const cors = defineMiddleware(({ event }) => handleCors(event, options))
