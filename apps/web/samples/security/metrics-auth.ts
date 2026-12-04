import { OPS_PASSWORD } from "#hamur/env/private"
import { basicAuth, defineMiddleware } from "hamur/server"

export const metricsAuth = defineMiddleware({
  server: basicAuth({ username: "ops", password: OPS_PASSWORD, realm: "metrics" }),
})
