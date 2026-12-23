import { defineMiddleware } from "hamur/app"
import { accessGuard } from "./server/access-guard.ts"

export const accessStep = defineMiddleware({ server: accessGuard })
