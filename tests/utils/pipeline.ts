import { join } from "node:path"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../packages/hamur/src/config/use.ts"))

/** The warning a pipeline without `routeRules()` logs when route rules are configured. */
export const ROUTE_RULES_WARNING =
  "defineServer fetch never calls routeRules(); redirects, rewrites, proxies, CORS, rate limits, body limits, timeouts and headers from route rules are ignored"

const SHARED = {
  "app/pages/index.ts": `export default () => "home";`,
  "public/hello.txt": "hi",
  "server/collect.ts": `export const seen = [];\nexport const collect = (server) => void server.addLogSink({ write(record) { if (record.msg.startsWith("HAMUR_W2023 defineServer fetch")) seen.push(record.msg); } });\n`,
  "server/routes.ts": `import { defineHandler } from "hamur/server";\nimport { seen } from "./collect.ts";\nexport const greet = defineHandler({ route: "/greet", method: "GET", raw: true, handler: () => new Response("hello") });\nexport const warnings = defineHandler({ route: "/warnings", method: "GET", raw: true, handler: () => Response.json(seen) });\n`,
}

/** A `pipeline(...)` with a stage of its own that answers `/health` and no `routeRules()`, under a route rule; `/warnings` lists the pipeline warnings logged. */
export const COMPOSED_APP = {
  ...SHARED,
  "server/health.ts": `export const health = async (request, _ctx, next) => (new URL(request.url).pathname === "/health" ? new Response("ok") : next());\n`,
  "server/index.ts": `import { defineServer } from "hamur/server";\nimport { pipeline, staticFiles, serverRoutes, pages, notFound } from "hamur/pipeline";\nimport { collect } from "./collect.ts";\nimport { health } from "./health.ts";\nexport { greet, warnings } from "./routes.ts";\nexport default defineServer({\n  plugins: [collect],\n  fetch: pipeline(health, staticFiles(), serverRoutes(), pages(), notFound()),\n});\n`,
}

/** A `fetch` written by hand that answers `/health` and gives the rest to `defaultPipeline`. */
export const DELEGATING_APP = {
  ...SHARED,
  "server/index.ts": `import { defineServer } from "hamur/server";\nimport { defaultPipeline } from "hamur/pipeline";\nimport { collect } from "./collect.ts";\nexport { greet, warnings } from "./routes.ts";\nexport default defineServer({\n  plugins: [collect],\n  fetch: (request, ctx) => (new URL(request.url).pathname === "/health" ? new Response("ok") : defaultPipeline(request, ctx)),\n});\n`,
}

export const pipelineConfig = (preset: string) =>
  `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: ${JSON.stringify(preset)}, routeRules: { "/": { headers: { "x-rule": "1" } } } }));`
