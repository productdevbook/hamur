import { activateLicense, checkLicense, deactivateLicense } from "@hamur/polar/server"
import { defineHandler, defineMiddleware, rateLimit, std } from "hamur/server"

const limited = defineMiddleware({ server: rateLimit({ limit: 20, window: 60 }) })
const field = std.string({ min: 1 })
export const activate = defineHandler({
  method: "POST",
  route: "/api/license/activate",
  middleware: [limited],
  input: std.object({ key: field, device: field }),
  handler: ({ key, device }) => activateLicense("pro", key, { label: device }),
})
export const check = defineHandler({
  method: "POST",
  route: "/api/license/check",
  middleware: [limited],
  input: std.object({ key: field, activation: field }),
  handler: ({ key, activation }) => checkLicense("pro", key, { activation }),
})
export const release = defineHandler({
  method: "POST",
  route: "/api/license/release",
  middleware: [limited],
  input: std.object({ key: field, activation: field }),
  handler: ({ key, activation }) => deactivateLicense(key, activation),
})
