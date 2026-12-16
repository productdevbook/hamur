import { defineConfig } from "hamur"
import type { RouteRule } from "hamur"

const docs: RouteRule = { prerender: true, headers: { "x-robots-tag": "all" } }
const legacy: RouteRule = { redirect: { to: "/docs", status: 301 } }

export default defineConfig(() => ({ routeRules: { "/docs/**": docs, "/old": legacy } }))
