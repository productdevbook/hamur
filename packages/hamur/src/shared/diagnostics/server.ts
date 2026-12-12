import type { DiagnosticRow } from "./row.ts"

export const DIAGNOSTICS = {
  HAMUR_E2001: {
    title: "A preset breaks the preset contract",
    messages: ['Preset "<name>" <the problem found>'],
    cause:
      "A preset (`definePreset`, or a preset module named in `preset`) lacks a field the preset contract needs, or a field has the wrong type. The message names the problem, for example that it has no entry.",
    fix: "Fix the preset as the message says.",
  },
  HAMUR_E2002: {
    title: "A preset module fails to load",
    messages: ['Preset "<spec>" failed to load: <error>'],
    cause:
      "The module named in `preset` threw when it was imported, or does not exist. The message ends with the error.",
    fix: "Fix the path of the module, or the error it throws.",
  },
  HAMUR_E2003: {
    title: "A custom preset has the name of a built-in preset",
    messages: ['Preset "<spec>" is named "<preset>", which a built-in preset has; give it another name'],
    cause: "A preset module has the name of a built-in preset.",
    fix: "Give the preset another `name`.",
  },
  HAMUR_E2004: {
    title: "Environment variables fail app/env.ts validation",
    messages: ["Invalid environment variables:\n<one line for each variable: its name and what is wrong>"],
    cause:
      "An environment variable is missing or invalid against the schema of `app/env.ts`, at the start of the server, in the build or while it prerenders. Each line names a variable and the reason.",
    fix: "Set or fix the variables the message lists.",
  },
  HAMUR_W2005: {
    title: "A CORS origin pattern with credentials also matches http origins",
    messages: ['routeRules["<pattern>"].cors: <looseOriginWarning>'],
    cause: "A `routeRules` entry has `cors` with credentials and an origin pattern that also matches `http:` origins.",
    fix: "Write the origins with `https://`, or match fewer origins.",
  },
  HAMUR_W2006: {
    title: "A runtimeConfig value names an environment variable that is not set",
    messages: ["<path> uses ${<name>}, which is not set"],
    cause: "A `runtimeConfig` value uses `${NAME}`, and the environment variable `NAME` is not set.",
    fix: "Set the variable, or remove the reference.",
    retired: true,
  },
  HAMUR_W2007: {
    title: "HAMUR_LOG_LEVEL or HAMUR_LOG_FORMAT has an invalid value",
    messages: [
      'HAMUR_LOG_LEVEL "<env>" is not a level; use <LEVEL_NAMES>',
      'HAMUR_LOG_FORMAT "<env>" is not a format; use json, pretty or false',
    ],
    cause:
      "`HAMUR_LOG_LEVEL` is not a log level, or `HAMUR_LOG_FORMAT` is not `json`, `pretty` or `false`. Hamur ignores it.",
    fix: "Set the variable to one of the values the message lists.",
  },
  HAMUR_W2008: {
    title: "The server makes an app key for this process",
    messages: ["HAMUR_KEY is not set; using a key for this process: sealed values do not survive a restart"],
    cause:
      "`HAMUR_KEY` is not set, so Hamur makes a key for this process. Sealed values (sessions, signed cookies) do not survive a restart.",
    fix: "Set `HAMUR_KEY` to a secret of your own.",
  },
  HAMUR_W2009: {
    title: "A set-cookie arrives after the response was sent",
    messages: ["set-cookie from <method> <url> arrived after the response was sent; it was dropped"],
    cause:
      "A server-side request made while the page rendered returned a `set-cookie` after the response was sent. The cookie is dropped.",
    fix: "Set the cookie before the response starts, or in a request of the browser.",
  },
  HAMUR_W2010: {
    title: "Several loaders prime one key",
    cause: "In dev, two loaders primed one `useAsyncData` key. The message names the key.",
    fix: "Prime a key in one loader.",
  },
  HAMUR_W2011: {
    title: "The payload holds a private runtime config value",
    messages: ["the payload of <path> holds the value of <key>: load returns what the browser may see"],
    cause: "In dev, the payload of a page holds the value of a private `runtimeConfig` key. The browser can see it.",
    fix: "Do not return the value from `load`. Keep secrets in the private part of `runtimeConfig`.",
  },
  HAMUR_W2012: {
    title: "A signed cookie is read after the response started streaming",
    messages: [
      'useCookie("<name>", { signed: true }) was read after the response started streaming on <url>; its value is not in the payload, so the client reads it as absent',
    ],
    cause:
      "`useCookie(name, { signed: true })` was read after the response started to stream. Its value is not in the payload, so the client reads it as absent.",
    fix: "Read the cookie before the first chunk, in the loader or a plugin.",
  },
  HAMUR_W2013: {
    title: "A status or header is set after the response headers are final",
    messages: ["<message> on <url>; ignored"],
    cause:
      "In dev, a component set the response status or a response header after the document's headers were final. It is ignored.",
    fix: "Set the status or header in the loader or in middleware.",
  },
  HAMUR_W2014: {
    title: "A parallel route slot has no page for the path and no default",
    messages: ["slot @<name> of <page> has no page for <path> and no default.<ext>; it renders nothing"],
    cause: "In dev, a slot has no page for the URL and no `default` file, so it renders nothing.",
    fix: "Add a page for the slot, or a `default.<ext>` file.",
  },
  HAMUR_W2015: {
    title: "A page's meta.ssr is looser than a parent's",
    cause:
      "In dev, a page sets `meta.ssr` to a looser value than a parent page does, so the page renders in the mode of the parent. The message names both.",
    fix: "Set the same or a stricter mode on the child.",
  },
  HAMUR_W2016: {
    title: "A data-only page sits on a page without scripts",
    messages: [
      '<pageNameOf> is "data-only" on the script-free page <url>, where no client renders it; it renders in full',
    ],
    cause: 'A page is `"data-only"` and its page has no scripts. No client renders it, so it renders in full.',
    fix: "Remove the data-only mode from the page, or turn scripts on for it.",
  },
  HAMUR_W2017: {
    title: "A partial name is used twice on one page",
    cause: "In dev, a partial name is used twice on one page.",
    fix: "Give each partial its own name.",
  },
  HAMUR_W2018: {
    title: "useAsyncData redirects after the response started streaming",
    messages: [
      'redirect("<redirected>") from useAsyncData after the response started streaming on <url>; the browser follows it after hydration',
    ],
    cause:
      "A `useAsyncData` handler redirected after the response had started streaming. The browser follows the redirect after hydration.",
    fix: "Redirect before the response starts, in `load` or in middleware.",
  },
  HAMUR_W2019: {
    title: "Island pages do not hydrate under hamur dev",
    messages: ["island pages do not hydrate under hamur dev yet; <url> shows its islands' server HTML"],
    cause: "Under `hamur dev`, an island page does not hydrate, and shows the islands' server HTML.",
    fix: "Use `hamur build` and `hamur preview` to test the islands.",
  },
  HAMUR_W2020: {
    title: "A load with blocking = false redirects or sets the status",
    messages: ["load of <loadFileOf> has blocking = false and cannot redirect or set the status"],
    cause: "A load with `blocking = false` redirected or set the status. The response was already sent.",
    fix: "Use a blocking load for a redirect or a status.",
  },
  HAMUR_W2021: {
    title: "A static page reads the request",
    cause:
      "A page that is prerendered (or static) reads the request: a cookie, a header, the session or the client address. A static page cannot read the request.",
    fix: "Read it on a page that is not static, or in a handler.",
  },
  HAMUR_W2022: {
    title: "A page has an inline script that the hash policy does not allow",
    messages: [
      "<policy> has an inline <script> that the hash policy does not allow (Hamur and the adapter did not write it); move it to a file or into useHead",
    ],
    cause:
      "A page has an inline `<script>` that the hash policy of `server.csp` does not allow. Hamur and the adapter did not write it.",
    fix: "Move the script to a file, or into `useHead`.",
  },
  HAMUR_W2023: {
    title: "defineServer fetch never calls a stage the app configures",
    messages: ["defineServer fetch never calls <stage>(); <what the stage does is ignored>"],
    cause:
      "`defineServer`'s `fetch` takes control of the app and does not call a stage the app configures, such as `routeRules()` or `pages()`, so the stage does nothing.",
    fix: "Call the stage from `fetch`, or remove what configures it.",
  },
  HAMUR_W2024: {
    title: "Cache tags pass the platform's limit",
    messages: ["Cache tags of <appPath> pass the <runtime> limit of <limit>; the last <cut> are not sent"],
    cause: "The cache tags of a page pass the limit of the platform. The last ones are not sent.",
    fix: "Use fewer tags.",
  },
  HAMUR_W2025: {
    title: "A route rule's cache-control is ignored on a page with a CSP nonce",
    messages: [
      "Route rule headers.cache-control is ignored on <pathname>: the page carries a CSP nonce and answers cache-control: no-store",
    ],
    cause:
      "A route rule sets `headers.cache-control` for a page that carries a CSP nonce. The page answers `cache-control: no-store` and the rule is ignored.",
    fix: "Remove the header from the rule, or serve the page without a nonce.",
  },
  HAMUR_W2026: {
    title: "rateLimit sees a request without a client address",
    messages: ['rateLimit: a request has no client address; counting it under "unknown" (set server.requestIP)'],
    cause: '`rateLimit` got a request with no client address, and counts it under `"unknown"`.',
    fix: "Set `server.requestIP`, as the message says.",
  },
  HAMUR_W2027: {
    title: "ipRestriction cannot read a request's client address",
    messages: [
      "ipRestriction: a request has no readable client address; refusing it (set server.requestIP)",
      'ipRestriction: the client address "<address>" does not parse; refusing it',
    ],
    cause:
      "`ipRestriction` could not read the client address of the request, or could not parse it, so it refuses the request.",
    fix: "Set `server.requestIP` so the client address is read.",
  },
  HAMUR_W2028: {
    title: "cacheTag() or cacheLife() runs outside a cached answer",
    cause: "`cacheTag()` or `cacheLife()` ran outside a cached answer, so it does nothing.",
    fix: "Call it inside a handler that is cached.",
  },
  HAMUR_W2029: {
    title: "A schema gives the OpenAPI document no JSON Schema",
    messages: [
      "<label> <part> schema has no ~standard.jsonSchema; documented as {}",
      "<label> <part> schema ~standard.jsonSchema.<direction> returned no object; documented as {}",
      "<label> <part> schema ~standard.jsonSchema.<direction> threw (<error>); documented as {}",
    ],
    cause:
      "The OpenAPI document needs a JSON Schema for a schema of a handler, and the schema library gives none (`~standard.jsonSchema` is missing, returns no object, or throws). The part is documented as `{}`.",
    fix: "Use a schema library that supports `~standard.jsonSchema`.",
  },
  HAMUR_W2030: {
    title: "An operationId is used more than once",
    messages: ['operationId "<id>" is used more than once; <method> <variant> gets "<id>_<count>"'],
    cause: "Two operations have the same `operationId`. The later ones get a number.",
    fix: "Give each operation its own `operationId`.",
  },
  HAMUR_W2031: {
    title: "A route documented in OpenAPI answers every method",
    messages: ["<documentPath> answers every method; documented as get, give it a method"],
    cause: "A route in the OpenAPI document answers every method, and the document lists it as `get`.",
    fix: "Give the route a `method`.",
  },
  HAMUR_W2032: {
    title: "A storage driver's increment is not atomic across instances",
    messages: ["increment on <names> is not atomic across instances"],
    cause:
      "The driver has no atomic increment, so Hamur reads, adds and writes the value in this process; two server instances can lose a count between them.",
    fix: "Use a driver that is atomic, or accept the limit.",
  },
  HAMUR_W2033: {
    title: "A storage mount is in memory on a preset that does not keep it",
    messages: ['storage "<name>" is in memory on <preset>; configure storage.<name>'],
    cause: "A storage mount is in memory on a preset that does not keep memory between requests.",
    fix: "Configure the mount in `storage.<name>`.",
  },
  HAMUR_W2034: {
    title: "event.context.nonce is not a valid nonce",
    messages: ["event.context.nonce is not a base64 string of at least 22 characters; no nonce is written"],
    cause: "`event.context.nonce` is not a base64 string of at least 22 characters, so no nonce is written.",
    fix: "Set a longer base64 nonce, or leave the nonce to Hamur.",
  },
  HAMUR_W2035: {
    title: "CSRF protection runs on plain http",
    messages: ["CSRF protection on plain http: a sibling subdomain can plant the cookie; use https"],
    cause: "CSRF protection runs on plain `http`, where a sibling subdomain can plant the cookie.",
    fix: "Use `https`.",
  },
  HAMUR_W2036: {
    title: "server.syncedState has no syncedState:access hook",
    messages: ["server.syncedState has no syncedState:access hook: every client may read and write every room"],
    cause:
      "`server.syncedState` is on and no `syncedState:access` hook is registered, so every client may read and write every room.",
    fix: "Add a hook for `syncedState:access`.",
  },
  HAMUR_W2037: {
    title: "server.logOtlp has no endpoint",
    messages: ["server.logOtlp has no endpoint; set server.logOtlp.endpoint or OTEL_EXPORTER_OTLP_LOGS_ENDPOINT"],
    cause: "`server.logOtlp` is on, and no endpoint is set.",
    fix: "Set `server.logOtlp.endpoint` or `OTEL_EXPORTER_OTLP_LOGS_ENDPOINT`.",
  },
  HAMUR_W2038: {
    title: "An OTLP protocol other than http/json is set",
    messages: ['<signal>: OTLP protocol "<protocol>" is not supported; Hamur sends http/json'],
    cause: "An OTLP protocol other than `http/json` is set. Hamur sends `http/json`.",
    fix: "Use `http/json`.",
  },
  HAMUR_W2039: {
    title: "An OTLP header is not valid",
    messages: ['<signal>: OTLP header "<name>" is not valid and was left out'],
    cause: "An OTLP header name or value is not valid and is left out.",
    fix: "Fix the header.",
  },
  HAMUR_W2040: {
    title: "The Prometheus metrics endpoint has no token",
    messages: [
      "metrics: the Prometheus endpoint <path> answers 404 until it has a token; set server.metrics.prometheus.token or HAMUR_METRICS_TOKEN, or token: false to make it public",
    ],
    cause: "The Prometheus metrics endpoint has no token, so it answers 404.",
    fix: "Set `server.metrics.prometheus.token` or `HAMUR_METRICS_TOKEN`, or set `token: false` to make it public.",
  },
  HAMUR_W2041: {
    title: "A WebSocket peer context is above Cloudflare's attachment size",
    messages: [
      "peer context of <whole> is above Cloudflare's 2048-byte socket attachment; it is not kept across hibernation",
    ],
    cause:
      "A WebSocket peer's context is larger than Cloudflare's 2048-byte socket attachment, so it is not kept across hibernation.",
    fix: "Keep less data in the peer's context.",
  },
  HAMUR_W2042: {
    title: "Vercel Deployment Protection blocks the ISR revalidation",
    messages: [
      "the ISR revalidation of <url> answered 401: Vercel Deployment Protection blocks VERCEL_URL; enable Protection Bypass for Automation so Vercel sets VERCEL_AUTOMATION_BYPASS_SECRET",
    ],
    cause: "The ISR revalidation request answered 401 because Vercel Deployment Protection blocks `VERCEL_URL`.",
    fix: "Enable Protection Bypass for Automation, so Vercel sets `VERCEL_AUTOMATION_BYPASS_SECRET`.",
  },
  HAMUR_W2043: {
    title: "revalidatePath needs server.cdnPurge.vercel to reach Vercel's ISR cache",
    messages: ['revalidatePath("<target>", "<target>") reaches Vercel\'s ISR cache only with server.cdnPurge.vercel'],
    cause:
      "`revalidatePath` is called on the Vercel preset and `server.cdnPurge.vercel` is not set, so it does not reach Vercel's ISR cache.",
    fix: "Set `server.cdnPurge.vercel`.",
  },
  HAMUR_W2044: {
    title: "A route rule's basicAuth password is a literal in the config",
    messages: [
      'Route rule "<pattern>" basicAuth.password is a literal in the config file, which ends up in the repository; use env("NAME")',
    ],
    cause: "A route rule's `basicAuth.password` is a string in the config file, which ends up in the repository.",
    fix: 'Declare the variable in `app/env.ts`, write `env("NAME")` and set the secret in the environment.',
  },
  HAMUR_W2045: {
    title: "A route rule does not protect files the platform serves itself",
    messages: ['Route rule "<pattern>" <key> does not protect files the <platform> platform serves itself'],
    cause: "A route rule with `basicAuth` or `ipRestriction` does not protect the files the platform serves itself.",
    fix: "Serve the files through the app, or protect them on the platform.",
  },
  HAMUR_W2046: {
    title: "A route rule's rateLimit is ignored on the static preset",
    messages: ['Route rule "<pattern>" rateLimit is ignored on the static preset'],
    cause: "A route rule sets `rateLimit` and the preset is `static`, which has no server.",
    fix: "Remove the rule, or use a server preset.",
  },
  HAMUR_W2047: {
    title: "A route rule's function is ignored on the preset",
    messages: ['Route rule "<pattern>" function is ignored on the <preset> preset'],
    cause: "A route rule sets `function` and the preset does not read it.",
    fix: "Remove it, or use a preset that reads it.",
  },
  HAMUR_W2048: {
    title: "rateLimit counts in memory on a platform with many instances",
    messages: [
      "rateLimit counts in memory on the <platform> preset: <alone>; mount storage.ratelimit on a shared driver",
    ],
    cause: "`rateLimit` counts in memory on a platform that runs many instances, so each counts alone.",
    fix: "Mount `storage.ratelimit` on a shared driver.",
  },
  HAMUR_W2049: {
    title: "A route rule's bodyLimit is above Vercel's request body limit",
    messages: ['bodyLimit on "<pattern>" is above Vercel\'s 4.5 MB request body limit'],
    cause: "A route rule's `bodyLimit` is above Vercel's 4.5 MB request body limit.",
    fix: "Use a limit of 4.5 MB or less.",
  },
  HAMUR_W2050: {
    title: "A route rule's timeout is at or above the platform's function duration",
    messages: [
      'Route rule "<pattern>" timeout <rule> is at or above the <platform> function\'s <duration> s duration; the platform ends the function first',
    ],
    cause:
      "A route rule's `timeout` is at or above the duration of the platform's function. The platform ends the function first.",
    fix: "Use a shorter `timeout`.",
  },
  HAMUR_W2051: {
    title: "A websocket option is not an object literal the build can read",
    messages: [
      "websocket of <path> (<label>) is not an object literal the build can read; connectWebSocket treats it as raw frames: write schema in the literal",
    ],
    cause:
      "The `websocket` option of a handler is not an object literal the build can read, so `connectWebSocket` treats the handler as raw frames.",
    fix: "Write `websocket` as an object literal with `schema`.",
  },
  HAMUR_W2052: {
    title: "websocket options are ignored on the cloudflare preset",
    messages: ["websocket <set> of <path> (<label>) <set> ignored on the cloudflare preset: workerd decides <set>"],
    cause: "Options of `websocket` are ignored on the `cloudflare` preset, where workerd decides them.",
    fix: "Remove the options.",
  },
  HAMUR_W2053: {
    title: "HAMUR_ISR_BYPASS_TOKEN is not set",
    messages: [
      "HAMUR_ISR_BYPASS_TOKEN is not set; this build generated one, so only its own functions can revalidate its ISR pages",
    ],
    cause:
      "`HAMUR_ISR_BYPASS_TOKEN` is not set. The build made one, so only its own functions can revalidate its ISR pages.",
    fix: "Set `HAMUR_ISR_BYPASS_TOKEN`.",
  },
  HAMUR_W2054: {
    title: "The static preset drops ISR paths",
    cause: "The app has `isr` paths and the preset is `static`. The static preset drops them.",
    fix: "Use a server preset, or prerender the paths.",
  },
  HAMUR_W2055: {
    title: "The static preset drops useDraftMode",
    messages: ["useDraftMode needs a server preset; the static preset supports preview mode only"],
    cause: "The app uses `useDraftMode` and the preset is `static`.",
    fix: "Use a server preset. The static preset supports preview mode only.",
  },
  HAMUR_W2056: {
    title: "The static preset drops site.tenants",
    messages: ["site.tenants needs a server preset; the static preset serves every host with site.url"],
    cause: "`site.tenants` is set and the preset is `static`.",
    fix: "Use a server preset.",
  },
  HAMUR_W2057: {
    title: "The static preset drops what only a server answers",
    messages: ["The static preset serves files only; these are dropped:\n  <one line for each part that is dropped>"],
    cause:
      "The preset is `static`, and the app has server routes, middleware or rules only a server applies. The static preset serves files only and drops them.",
    fix: "Use a server preset, or remove what is dropped.",
  },
  HAMUR_W2058: {
    title: "compatibility_date is older than Hamur's minimum",
    messages: [
      "compatibility_date <given> is older than Hamur's minimum <COMPATIBILITY_DATE>; using <COMPATIBILITY_DATE>",
    ],
    cause: "`compatibility_date` in the wrangler config is older than Hamur's minimum, so Hamur uses the minimum.",
    fix: "Raise `compatibility_date`.",
  },
  HAMUR_W2059: {
    title: "A storage mount's Cloudflare binding has no id",
    messages: [
      'storage mount "<mount>" uses the <config> binding "<binding>", which has no id and is not in the app\'s wrangler config; set cloudflare.bindings.<binding>.id or env <variable>, or add a <resource> entry with binding "<binding>"',
    ],
    cause: "A storage mount uses a Cloudflare binding that has no id, and is not in the app's wrangler config.",
    fix: "Set `cloudflare.bindings.<binding>.id` or its environment variable, or add the resource to the wrangler config.",
  },
  HAMUR_W2060: {
    title: "The cloudflare preset replaces assets keys of the app's wrangler config",
    messages: [
      'assets.not_found_handling "<handling>" is replaced by "none": Hamur answers a miss itself',
      'assets.base_path "<path>" is left out: the public files are already below app.baseURL "<base>"',
    ],
    cause:
      "The app's wrangler config sets an `assets` key that the `cloudflare` preset replaces, for example `assets.not_found_handling`. Hamur answers a miss itself.",
    fix: "Remove the key from the wrangler config.",
  },
  HAMUR_W2061: {
    title: "run_worker_first cannot hold what the route rules need",
    cause: "`run_worker_first` cannot hold what the route rules need. The message says which rules.",
    fix: "Reduce the rules, or set `run_worker_first` by hand.",
  },
  HAMUR_W2062: {
    title: "_routes.json cannot hold every rule",
    cause: "`_routes.json` cannot hold every rule of the route rules.",
    fix: "Reduce the rules.",
  },
  HAMUR_W2063: {
    title: "A route rule's rewrite is not written on vercel-static",
    messages: ['Route rule "<key>" rewrite is not written: the vercel-static preset has no function to answer it'],
    cause: "A route rule's `rewrite` is not written on `vercel-static`, which has no function to answer it.",
    fix: "Use a server preset, or remove the rewrite.",
  },
  HAMUR_W2064: {
    title: "A route rule's redirect cannot be written as a Vercel route",
    messages: ['Route rule "<key>" redirect is not written: a Vercel route cannot fill a :param in "<redirect>"'],
    cause: "A route rule's `redirect` has a `:param` Vercel's route format cannot fill.",
    fix: "Write the redirect without a param.",
  },
  HAMUR_W2065: {
    title: "The redirects file is not written on vercel-static",
    messages: [
      "The redirects file is not written to config.json: the vercel-static preset has no function to answer it",
    ],
    cause: "The redirects file is not written to `config.json`, since `vercel-static` has no function to answer it.",
    fix: "Use a server preset, or write the redirects in `vercel.json` yourself.",
  },
  HAMUR_W2066: {
    title: "Vercel Queues is a beta feature",
    messages: ["Vercel Queues is a beta feature"],
    cause: "The app uses Vercel Queues, which is a beta feature.",
    fix: "Nothing to change. Expect the feature to change.",
  },
  HAMUR_W2067: {
    title: "The platform's files cannot change a security header as a route rule says",
    cause:
      "A route rule sets a security header that the platform's header file (`_headers`) cannot change as the rule says.",
    fix: "Change the rule, or set the header on the platform.",
  },
  HAMUR_W2068: {
    title: "A route rule's headers are applied by the function alone",
    cause: "On EdgeOne, a route rule's headers are applied by the function alone.",
    fix: "Serve the path through the function.",
  },
  HAMUR_W2069: {
    title: "_redirects leaves out redirects that access rules may cover",
    messages: [
      "_redirects leaves out the redirects that basicAuth or ipRestriction may cover, since the <hamur> platform answers _redirects before the function checks access; the function answers them: <held>",
    ],
    cause:
      "`_redirects` leaves out redirects that `basicAuth` or `ipRestriction` rules may cover, since the platform answers `_redirects` before the function checks access. The function answers those.",
    fix: "Nothing to change, or remove the access rule.",
  },
  HAMUR_W2070: {
    title: "_headers or _redirects passes Cloudflare's limits",
    cause: "The `_headers` or `_redirects` file passes Cloudflare's limits.",
    fix: "Reduce the rules.",
  },
  HAMUR_W2071: {
    title: 'function.runtime "edge" is set on the netlify preset',
    messages: [
      'function.runtime "edge" is not read on the netlify preset (route rules <patterns>); use --preset netlify-edge',
    ],
    cause: '`function.runtime: "edge"` is set on the `netlify` preset, which does not read it.',
    fix: "Use `--preset netlify-edge`.",
  },
  HAMUR_W2072: {
    title: "function.maxDuration is set on the netlify preset",
    messages: ['function.maxDuration is not read on the netlify preset (route rule "<pattern>")'],
    cause: "`function.maxDuration` is set in a route rule on the `netlify` preset, which does not read it.",
    fix: "Remove it.",
  },
  HAMUR_W2073: {
    title: "The Netlify Edge Function's excluded paths are collapsed",
    cause: "The paths excluded from the Netlify Edge Function are collapsed.",
    fix: "Reduce the number of excluded paths.",
  },
  HAMUR_W2074: {
    title: "The app's web.config keeps an entry Hamur would write",
    cause: "The app's `web.config` has an entry that Hamur would write. The app's entry is kept.",
    fix: "Remove the entry from the app's file, or leave it.",
  },
  HAMUR_W2075: {
    title: "Azure Static Web Apps runs the API on Node 22",
    messages: [
      "Azure Static Web Apps runs the API on Node 22, below Hamur's Node 24; the build targets Node 22 APIs only",
    ],
    cause: "Azure Static Web Apps runs the API on Node 22, below Hamur's Node 24.",
    fix: "Use Node 22 APIs only.",
  },
  HAMUR_W2076: {
    title: "tasks.queue is set on a preset that does not read it",
    messages: [
      "tasks.queue is used on the cloudflare and vercel presets only",
      "tasks.queue.binding is read on the cloudflare preset only",
    ],
    cause:
      "`tasks.queue` is set on a preset that does not read it. Only `cloudflare` and `vercel` do, and `binding` is read on `cloudflare` only.",
    fix: "Use one of those presets, or remove the option.",
  },
  HAMUR_W2077: {
    title: "server.cdnPurge names a host other than the preset's",
    messages: ["server.cdnPurge.<host> is read by the <host> preset only"],
    cause:
      "Each preset reads only the `server.cdnPurge` entry of its own host, so an entry for another host is never used by this build.",
    fix: "Set the host of the preset.",
  },
  HAMUR_W2078: {
    title: "A server.cdnPurge token is a literal string",
    messages: [
      'server.cdnPurge.<host>.token is a literal string, which the build writes into the server output; use env("NAME") to read it at server start',
    ],
    cause:
      "`server.cdnPurge.<host>.token` is a literal string in the config, which the build writes into the server output.",
    fix: 'Declare the variable in `app/env.ts` and write `env("NAME")`, so the token is read at server start.',
  },
  HAMUR_W2079: {
    title: "A feature the app uses is experimental or not supported on the preset",
    cause: "The app uses a feature that is experimental, or not supported on this preset. The message names it.",
    fix: "Use a preset that supports it, or remove the feature.",
  },
  HAMUR_W2080: {
    title: "A server or node option is set on a preset that does not read it",
    messages: [
      "server.<key> is read by the bun and node presets only",
      "server.http2 is read by the bun preset only",
      "node.cluster is read by the node preset only",
    ],
    cause:
      "Options such as `server.port`, `server.http3` and `node.cluster` configure the server that the `bun` and `node` presets start; other presets run on a platform that starts its own.",
    fix: "Use the preset that reads it (`bun` or `node`), or remove the option.",
  },
  HAMUR_W2081: {
    title: "A route rule cannot be written to staticwebapp.config.json",
    cause:
      "`staticwebapp.config.json` cannot express a wildcard in the middle of a route, a constraint, an optional segment or a redirect target with params, so the function applies that rule to the requests it answers.",
    fix: "Change the rule.",
  },
  HAMUR_W2082: {
    title: "A Trusted Types violation in dev",
    cause: "A Trusted Types violation occurred in dev.",
    fix: "Use a policy for the code the message names.",
  },
  HAMUR_W2083: {
    title: "server.http3 is on and the build finds no TLS",
    messages: [
      "server.http3 needs TLS and server.https is not set; the server starts only with HAMUR_SSL_KEY and HAMUR_SSL_CERT set",
    ],
    cause:
      "`server.http3` is `true`, `server.https` is not set, and the build's environment does not hold both `HAMUR_SSL_KEY` and `HAMUR_SSL_CERT`. The host of the server may still supply them.",
    fix: "Set `server.https`, or set `HAMUR_SSL_KEY` and `HAMUR_SSL_CERT` where the server runs.",
  },
  HAMUR_E2084: {
    title: "HTTP/3 is on and the server has no TLS",
    messages: ["HTTP/3 needs TLS; set server.https, or HAMUR_SSL_KEY and HAMUR_SSL_CERT"],
    cause:
      "`server.http3` or `HAMUR_HTTP3` turns HTTP/3 on for the `bun` or `bun-compile` server, which serves QUIC only over TLS, and neither `server.https` nor the `HAMUR_SSL_KEY` and `HAMUR_SSL_CERT` pair is set.",
    fix: "Set `server.https`, or `HAMUR_SSL_KEY` and `HAMUR_SSL_CERT`, or turn HTTP/3 off.",
  },
  HAMUR_E2085: {
    title: "HTTP/3 is on and the server listens on a Unix socket",
    messages: [
      "HTTP/3 listens on UDP and cannot serve a Unix socket; remove HAMUR_UNIX_SOCKET and server.unix, or turn HTTP/3 off",
    ],
    cause: "`server.http3` or `HAMUR_HTTP3` turns HTTP/3 on and `HAMUR_UNIX_SOCKET` is set; HTTP/3 needs a UDP port.",
    fix: "Remove `HAMUR_UNIX_SOCKET`, or turn HTTP/3 off.",
  },
  HAMUR_E2086: {
    title: "Node is older than the server supports",
    messages: ["This server needs Node <major> or newer; this is Node <version>"],
    cause:
      "The server a node build wrote runs under a Node older than the minimum. The server exits before it listens.",
    fix: "Run the server with Node 24 or newer, or build with a preset for the platform the server runs on.",
  },
  HAMUR_W2087: {
    title: "The server output is larger than the preset's platform takes",
    messages: ["The server output is <size>; <preset> takes at most <limit> (<source>). Largest files: <five>"],
    cause:
      "The files the build wrote for the server, measured as the platform measures them (the file sizes, or their gzip sizes), add up to more than the preset's platform deploys. The message names the limit, the page that states it and the five largest files.",
    fix: "Make the largest files smaller: split or drop a dependency, leave out assets the server reads, or turn off source maps. Or deploy on a preset whose platform takes more.",
  },
  HAMUR_W2088: {
    title: "A cached render reads what the cache fork drops",
    messages: [
      '<route> read <what> in a cached render, which drops it; list it in routeRules["<pattern>"].cache.varies or read it outside the cached render',
    ],
    cause:
      "A route rule that caches its answers (`cache`, `swr` or `isr`) renders on a fork of the request that carries only the headers `cache.varies` lists, so a read of the cookie, another header, the session, the client address, the user agent or the geolocation answers nothing and every visitor gets the same answer.",
    fix: "List the header in `cache.varies`, or read it outside the cached render.",
  },
  HAMUR_E2089: {
    title: "A middleware list holds something defineMiddleware did not make",
    messages: [
      "middleware[<index>] of a server function must be defineMiddleware(…)",
      "middleware[<index>] of <file> must be defineMiddleware(…) or { route, handler }",
      "handlerMiddleware[<index>] of <file> must be defineMiddleware(…)",
      "handlerMiddleware must hold only defineMiddleware(…)",
    ],
    cause:
      "An entry of `middleware` of a handler or of `defineServer`, or of a `handlerMiddleware` list, is not the value `defineMiddleware` returns.",
    fix: "Make each entry with `defineMiddleware`, or with `{ route, handler }` in the `middleware` of `defineServer`.",
  },
  HAMUR_E2090: {
    title: "An option that takes a schema is given something that is not a Standard Schema",
    messages: [
      "output must be a Standard Schema",
      "errors[<status>] must be a Standard Schema",
      "propsSchema of <component> must be a Standard Schema",
    ],
    cause:
      "`output` or an entry of `errors` of `defineHandler`, or the `propsSchema` of a server component, has no `~standard.validate` function.",
    fix: "Pass a schema from a library that implements Standard Schema, such as Valibot, Zod or ArkType.",
  },
  HAMUR_E2091: {
    title: "A handler option needs a method the handler does not have",
    messages: [
      'cache needs method "GET"',
      'prerender needs method "GET"',
      'batch needs method "POST"',
      'jsonRpc needs method "POST"',
      'live needs method "GET"',
      'websocket needs method "GET"',
    ],
    cause:
      "`cache`, `prerender`, `batch`, `jsonRpc`, `live` or `websocket` is set on a handler whose `method` is not the one that option answers.",
    fix: "Set `method` to the one the message names, or remove the option.",
  },
  HAMUR_E2092: {
    title: "Two options of a handler cannot be used together",
    messages: [
      "authorize cannot be used with cache or prerender: a stored answer is not checked",
      "raw cannot be used with cache: a raw answer is not stored",
      "route cannot be used with batch: a route answers one call",
      "events cannot be used with output: a route has one success body",
      "jsonRpc cannot be used with handler, input, output, raw, status, events, cache, prerender, batch or live: its methods answer",
      "jsonRpc method <name> cannot have route, raw, websocket, batch, live or jsonRpc",
      "websocket message cannot be used with jsonRpc: the methods answer each message",
      "websocket cannot be used with input, output, events, raw or status: a socket has hooks, not an answer",
      "websocket cannot be used with handler: a socket has hooks, not an answer",
      "live cannot be used with route, raw, websocket, jsonRpc, batch, cache, prerender, output or form: a live handler answers its own stream",
    ],
    cause:
      "A `defineHandler` call sets two options that exclude each other, because one of them stores, checks or answers what the other would produce. The message names the pair and why.",
    fix: "Remove one of the two options.",
  },
  HAMUR_E2093: {
    title: "A handler option needs a route",
    messages: ["status needs route", "events needs route", "jsonRpc needs a route", "websocket needs a route"],
    cause: "`status`, `events`, `jsonRpc` or `websocket` is set on a handler that has no `route`.",
    fix: "Give the handler a `route`, or remove the option.",
  },
  HAMUR_E2094: {
    title: "A handler's timeout is not a number of seconds",
    messages: ["timeout must be a number of seconds above 0 and at most 86400"],
    cause: "The `timeout` of a handler is not a number above 0 and at most 86400 (one day).",
    fix: "Set `timeout` to a number of seconds from just above 0 to 86400.",
  },
  HAMUR_E2095: {
    title: "A handler's status is not a success status",
    messages: ["status must be an integer from 200 to 299"],
    cause: "The `status` of a handler with a `route` is not an integer from 200 to 299.",
    fix: "Set `status` to a 2xx status. A handler answers an error by throwing `createError`.",
  },
  HAMUR_E2096: {
    title: "A handler's errors option is not an object of statuses to schemas",
    messages: [
      "errors must be an object of statuses to Standard Schemas",
      "errors key <key> must be a status from 400 to 599",
    ],
    cause:
      "`errors` of a handler is not an object, or a key of it is not an integer status from 400 to 599 written without a sign, a leading zero or an exponent.",
    fix: "Write `errors` as an object whose keys are error statuses and whose values are Standard Schemas.",
  },
  HAMUR_E2097: {
    title: "A handler is called outside a request",
    messages: [
      "<handler> was called in task <task>, which runs outside a request; move the shared code into a function both import",
      "<handler> called on the server outside a request; pass { event }",
    ],
    cause:
      "Code on the server called a handler where no request is running, such as module scope, a timer or a task, and passed no `event`.",
    fix: "Call the handler inside a request, or pass `{ event }`. In a task, move the shared code into a function both import.",
  },
  HAMUR_E2098: {
    title: "The methods of jsonRpc are not handlers",
    messages: [
      "jsonRpc needs methods: an object of handlers made with defineHandler",
      "jsonRpc method <name> must be a handler made with defineHandler",
    ],
    cause: "`jsonRpc.methods` is not an object, or one of its values is not a handler made with `defineHandler`.",
    fix: "Make `jsonRpc.methods` an object whose values are made with `defineHandler`.",
  },
  HAMUR_E2099: {
    title: "The maxBatchSize of jsonRpc is not a positive integer",
    messages: ["jsonRpc maxBatchSize must be a positive integer (got <value>)"],
    cause: "`jsonRpc.maxBatchSize` is set to something other than a positive integer.",
    fix: "Set `maxBatchSize` to a positive integer, or remove it for the default.",
  },
  HAMUR_E2100: {
    title: "A live handler is not an async generator function",
    messages: ["live needs handler to be an async generator function (async function*)"],
    cause: "A handler with `live` has a `handler` that is not an `async function*`.",
    fix: "Write the handler as `async function*` and `yield` each value.",
  },
  HAMUR_E2101: {
    title: "A handler has no endpoint to give",
    messages: [
      "<handler> has no endpoint: nothing in the client build reaches it. Import it from client code or give it a route",
    ],
    cause:
      "Code reads the `url` of a handler that no client code imports and that has no `route`, so the build wrote no endpoint for it.",
    fix: "Import the handler from client code, or give it a `route`.",
  },
  HAMUR_E2102: {
    title: "A handler returned a value its output schema refuses",
    messages: ["<handler> returned a value its output schema refuses: <issue> at <path>"],
    cause:
      "The value a handler returned does not pass its `output` schema. The caller sees a plain 500 and the log has the message.",
    fix: "Return a value the `output` schema accepts, or change the schema.",
  },
  HAMUR_E2103: {
    title: "A middleware calls next() more than once",
    messages: ["next() called more than once"],
    cause: "A middleware of a handler or of `defineServer` called `next()` a second time for one request.",
    fix: "Call `next()` once, and return or await its answer.",
  },
  HAMUR_E2104: {
    title: "A batch handler returned the wrong number of results",
    messages: ["Batch function <handler> returned <count> results for <count> inputs"],
    cause: "A handler with `batch` returned something other than an array with one result for each input it was given.",
    fix: "Return an array of the same length as its inputs, in the same order.",
  },
  HAMUR_E2105: {
    title: "A server handler file does not export a defineHandler value",
    messages: ["<handler> is not defined with defineHandler", "<file> is not defined with defineHandler"],
    cause:
      "The server loaded the module of a handler or server route and what it exports is not a value made with `defineHandler`.",
    fix: "Export the handler as `export const name = defineHandler({ … })`, or as the default export of a route file.",
  },
  HAMUR_E2106: {
    title: "The adapter cannot render an island",
    messages: [
      "The <adapter> adapter exports no renderComponent from its server entry, which island pages need",
      "The app's adapter exports no renderComponent from its server entry, which an island's children need",
    ],
    cause:
      "The app has an island page, or a foreign island with children, and its adapter's server entry does not export `renderComponent`.",
    fix: "Use an adapter that renders islands, or make the page without islands.",
  },
  HAMUR_E2107: {
    title: "A headers function sets a cookie",
    messages: ["headers() of <file> returned set-cookie; set a cookie with setCookie in the handler"],
    cause: "The `headers` export of a page, layout or error page returned a `set-cookie` header.",
    fix: "Remove `set-cookie` from `headers`; set the cookie with `setCookie` in a handler or a load.",
  },
  HAMUR_E2108: {
    title: "A static page reads the request and the prerender fails",
    messages: ["<file> reads <what>; a static page cannot read the request (at <function> <file>:<line>)"],
    cause:
      "A page with `ensureStatic` reads a cookie, a header, the session or the client address while the prerender runs its load, where no visitor's request exists.",
    fix: "Move the read to a page that is rendered per request, or remove `ensureStatic` from the route rule.",
  },
  HAMUR_E2109: {
    title: "A rewrite points outside the app's base URL",
    messages: ["rewrite target <path> resolves outside app.baseURL <baseURL>"],
    cause:
      "The `rewrite` of a route rule, or the path a rewrite hands to the server, resolves to another origin or to a path outside `app.baseURL`.",
    fix: "Rewrite to a path under `app.baseURL`; to send the visitor elsewhere, use a redirect.",
  },
  HAMUR_E2110: {
    title: "A stage of the pipeline ran twice for one request",
    messages: ["<stage>() ran twice for one request"],
    cause: "The `fetch` of `defineServer` called one stage of the default pipeline a second time for one request.",
    fix: "Call each stage at most once.",
  },
  HAMUR_E2111: {
    title: "The fetch of defineServer did not answer a Response",
    messages: ["defineServer fetch must answer a Response (got <type>)"],
    cause: "The `fetch` function of `defineServer` returned something other than a `Response`.",
    fix: "Return a `Response`, or the answer of a stage of the pipeline.",
  },
  HAMUR_E2112: {
    title: "A plugins entry of defineServer is not a plugin",
    messages: ["plugins[<index>] of <file> must be a function from definePlugin (got <type>)"],
    cause: "An entry of `plugins` of `defineServer` is not the function `definePlugin` returns.",
    fix: "Make each entry with `definePlugin`.",
  },
  HAMUR_E2113: {
    title: "A middleware with a client part is listed in middleware of defineServer",
    messages: [
      "<file>: middleware[<index>] has a client part, which a request list never runs; list it in handlerMiddleware",
    ],
    cause:
      "An entry of `middleware` of `defineServer` was made with a `client` part, which only a handler's call from the browser runs.",
    fix: "List the middleware in `handlerMiddleware`, or remove its `client` part.",
  },
  HAMUR_E2114: {
    title: "The error, render or fetch of defineServer is not a function",
    messages: [
      "error of <file> must be a function from defineErrorHandler (got <type>)",
      "render of <file> must be a function from defineRenderHandler (got <type>)",
      "fetch of <file> must be a function of (request, ctx) such as pipeline(…) (got <type>)",
    ],
    cause: "`error`, `render` or `fetch` of `defineServer` is set to a value that is not a function.",
    fix: "Make `error` with `defineErrorHandler`, `render` with `defineRenderHandler`, and `fetch` with `pipeline(…)` or a function of `(request, ctx)`.",
  },
  HAMUR_E2115: {
    title: "A new URL() asset has no file for its name",
    messages: ["Unknown asset for new URL(): <key>"],
    cause:
      "A `new URL()` whose path is built from a variable is given a name that no file the path can match has, so the build wrote no asset for it.",
    fix: "Use a name of a file the pattern matches, or add the file.",
  },
  HAMUR_E2116: {
    title: "The page has no root element for the app",
    messages: ["Hamur root element #<id> not found; check app.rootId"],
    cause:
      "The HTML the client runs on has no element with the id `app.rootId`, because a custom document, a proxy or a script removed or renamed it.",
    fix: "Keep an element with the id `app.rootId` in the document, or set `app.rootId` to the id it has.",
  },
  HAMUR_E2117: {
    title: "refresh() is called with a handler that is not a GET",
    messages: ["refresh() takes a GET handler; <handler> is <method>"],
    cause: "`refresh` primes the answer of a read, and the handler it was given has another method.",
    fix: "Pass a handler whose `method` is `GET`.",
  },
  HAMUR_E2118: {
    title: "A page's meta.ssr is not a rendering mode",
    messages: [
      'meta.ssr of <page> must be true, false, "data-only" or a function (got <value>)',
      'meta.ssr of <page> must return true, false or "data-only" (got <value>)',
    ],
    cause:
      '`meta.ssr` of a page is a value other than `true`, `false`, `"data-only"` or a function, or the function returned one of those other values or a promise.',
    fix: 'Set `meta.ssr` to `true`, `false` or `"data-only"`, or to a function that returns one of them synchronously.',
  },
  HAMUR_E2119: {
    title: "HAMUR_APP_BASE_URL is not a path",
    messages: ['HAMUR_APP_BASE_URL must be a path such as "/docs/" (got <value>)'],
    cause:
      "`HAMUR_APP_BASE_URL` is set when `experimental.runtimeBaseURL` is on and is not an absolute path: it has no leading `/`, starts with `//`, or holds `?`, `#` or `\\`.",
    fix: 'Set it to a path such as `"/docs/"`, or unset it to use `app.baseURL`.',
  },
  HAMUR_E2120: {
    title: "HAMUR_ORIGIN is not an origin",
    messages: ['HAMUR_ORIGIN must be an origin such as "https://example.com" (got <value>)'],
    cause:
      "`HAMUR_ORIGIN` is set to something that is not a scheme and host, such as a path or a value without `https://`.",
    fix: 'Set it to an origin such as `"https://example.com"`, or unset it to use `app.origin`.',
  },
  HAMUR_E2121: {
    title: "HAMUR_APP_CDN_URL is not an absolute URL",
    messages: ['HAMUR_APP_CDN_URL must be an absolute URL such as "https://cdn.example.com/" (got <value>)'],
    cause: "`HAMUR_APP_CDN_URL` is set to something that is not an absolute `http` or `https` URL.",
    fix: 'Set it to a URL such as `"https://cdn.example.com/"`, set it to an empty string for no CDN, or unset it to use `app.cdnURL`.',
  },
  HAMUR_E2122: {
    title: "A prerendered page's file is missing beside a server bundle that left the page out",
    messages: [
      "<path> is a prerendered page whose file this server could not read; its code is not in this server bundle. Deploy .output/public with .output/server",
    ],
    cause:
      "The build served this page as its prerendered file only, so the server bundle holds no code to render it, and the server found no file for its URL: `.output/public` and `.output/server` come from different builds, or the public files were not deployed.",
    fix: "Deploy `.output/public` and `.output/server` of the same build together.",
  },
  HAMUR_W2123: {
    title: "The server's source maps are larger than Cloudflare takes",
    messages: [
      'The server source maps are <size>, over the <limit> Cloudflare takes (<source>); wrangler.json sets upload_source_maps to false so the deploy is not refused. The maps hold the sources of your files: set build.sourcemap.serverSources to false (the default) to write them without, set build.sourcemap.server to "none" to stop writing them, or set upload_source_maps in your wrangler config to decide yourself',
      'The server source maps are <size>, over the <limit> Cloudflare takes (<source>); wrangler.json sets upload_source_maps to false so the deploy is not refused. The maps hold the sources of your files, which the string form of build.sourcemap writes: use the object form, { server: "linked" }, to write them without, or { server: "none" } to stop writing them, or set upload_source_maps in your wrangler config to decide yourself',
      'The server source maps are <size>, over the <limit> Cloudflare takes (<source>); wrangler.json sets upload_source_maps to false so the deploy is not refused. Set build.sourcemap.server to "none" to stop writing them, or set upload_source_maps in your wrangler config to decide yourself',
    ],
    cause:
      "Wrangler uploads the source maps of the Worker beside it, and Cloudflare refuses a version whose maps are over 60 MiB encoded or 15 MiB gzipped. The server build wrote maps past that, so the cloudflare preset writes `upload_source_maps: false` into `.output/wrangler.json`; the Worker deploys and an uncaught exception names the bundle instead of the source. Maps written with `build.sourcemap.serverSources` set to `true` hold the full text of every source file, about three quarters of their size.",
    fix: 'Set `build.sourcemap.serverSources` to `false` (the default) to write the maps without the sources, set `build.sourcemap.server` to `"none"`, make the server bundle smaller, or set `upload_source_maps` in your own wrangler config, which the build keeps as written.',
  },
  HAMUR_W2124: {
    title: "Server source maps are asked for on a preset that deploys none",
    messages: [
      "<setting> is <value>, but the <preset> preset deploys no server source maps; none are written",
      'build.sourcemap.server is "linked", but the Edge Function of a routeRules function: { runtime: "edge" } rule deploys no server source maps; none are written',
    ],
    cause:
      "`build.sourcemap.server` (or `serverSources`, or a `build.sourcemap` string) asks for server source maps, and the preset's deployed output cannot hold them: its copy of the server leaves them out, or it deploys no server. The build writes none.",
    fix: 'Remove `build.sourcemap.server` for this preset, or set it to `"none"`. To publish the client maps alone, set `build.sourcemap` to `{ client: "linked" }`.',
  },
  HAMUR_E2125: {
    title: "A length or limit of a std schema is not a number it takes",
    messages: [
      "std.<builder> <option> must be a whole number of 0 or more (got <value>)",
      "std.<builder> <option> must be a finite number (got <value>)",
    ],
    cause:
      "The `min` or `max` of `std.string` or `std.array` is not a whole number of 0 or more, or the `min` or `max` of `std.number` or `std.integer` is not a finite number.",
    fix: "Give a whole number of 0 or more for a length or an item count, and a finite number for `std.number` and `std.integer`.",
  },
  HAMUR_E2126: {
    title: "The pattern of std.string cannot be used",
    messages: ["std.string pattern must be a RegExp", "std.string pattern must not use the g or y flag"],
    cause:
      "The `pattern` of `std.string` is not a `RegExp`, or it has the `g` or `y` flag: a stateful `RegExp` would answer differently on each call.",
    fix: "Give a `RegExp` without the `g` and `y` flags.",
  },
  HAMUR_E2127: {
    title: "std.literal or std.enum is given a value it does not take",
    messages: [
      "std.literal takes a string, number, boolean or null",
      "std.enum needs at least one value",
      "std.enum takes strings or numbers",
    ],
    cause:
      "`std.literal` takes a string, a finite number, a boolean or `null`; `std.enum` takes a non-empty list of strings or finite numbers.",
    fix: "Give `std.literal` one of those values and `std.enum` a list of strings or numbers with at least one value.",
  },
  HAMUR_E2128: {
    title: "std.object, std.array, std.optional or std.nullable is given something that is not a Standard Schema",
    messages: [
      "std.object takes an object of Standard Schemas",
      'std.object member "<key>" is not a Standard Schema',
      "std.array item is not a Standard Schema",
      "std.optional takes a Standard Schema",
      "std.nullable takes a Standard Schema",
    ],
    cause:
      "The shape of `std.object` is not an object, a member of it is not a Standard Schema, or the schema given to `std.array`, `std.optional` or `std.nullable` is not one.",
    fix: "Pass an object of schemas to `std.object`, and a schema built by `std` or by another Standard Schema library to the others.",
  },
  HAMUR_E2129: {
    title: "A std schema is asked for a JSON Schema target it does not write",
    messages: ['std: JSON Schema target "<target>" is not supported; use "draft-2020-12"'],
    cause:
      "`jsonSchema.input` or `jsonSchema.output` of a `std` schema was called with a target other than `draft-2020-12`.",
    fix: 'Call it with `{ target: "draft-2020-12" }`.',
  },
} as const satisfies Record<string, DiagnosticRow>
