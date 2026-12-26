import type { DiagnosticRow } from "./row.ts"

export const DIAGNOSTICS = {
  HAMUR_E2001: {
    title: "A preset breaks the preset contract",
    message: "Preset{label} {problem}",
    cause:
      "A preset (`definePreset`, or a preset module named in `preset`) lacks a field the preset contract needs, or a field has the wrong type. The message names the problem, for example that it has no entry.",
    fix: "Fix the preset as the message says.",
  },
  HAMUR_E2002: {
    title: "A preset module fails to load",
    message: "Preset {spec} failed to load: {error}",
    cause:
      "The module named in `preset` threw when it was imported, or does not exist. The message ends with the error.",
    fix: "Fix the path of the module, or the error it throws.",
  },
  HAMUR_E2003: {
    title: "A custom preset has the name of a built-in preset",
    message: "Preset {spec} is named {preset}, which a built-in preset has; give it another name",
    cause: "A preset module has the name of a built-in preset.",
    fix: "Give the preset another `name`.",
  },
  HAMUR_E2004: {
    title: "Environment variables fail app/env.ts validation",
    message: "{intro}Invalid environment variables:\n{lines}",
    cause:
      "An environment variable is missing or invalid against the schema of `app/env.ts`, at the start of the server, in the build or while it prerenders. Each line names a variable and the reason.",
    fix: "Set or fix the variables the message lists.",
  },
  HAMUR_W2005: {
    title: "A CORS origin pattern with credentials also matches http origins",
    message: "{place}: origin {pattern} with credentials also matches http: origins; start it with ^https:",
    cause: "A `routeRules` entry has `cors` with credentials and an origin pattern that also matches `http:` origins.",
    fix: "Write the origins with `https://`, or match fewer origins.",
  },
  HAMUR_W2006: {
    title: "A runtimeConfig value names an environment variable that is not set",
    message: "{path} uses ${{{name}}}, which is not set",
    cause: "A `runtimeConfig` value uses `${NAME}`, and the environment variable `NAME` is not set.",
    fix: "Set the variable, or remove the reference.",
    retired: true,
  },
  HAMUR_W2007: {
    title: "HAMUR_LOG_LEVEL or HAMUR_LOG_FORMAT has an invalid value",
    message: "{name} {value} is not a {kind}; use {allowed}",
    cause:
      "`HAMUR_LOG_LEVEL` is not a log level, or `HAMUR_LOG_FORMAT` is not `json`, `pretty` or `false`. Hamur ignores it.",
    fix: "Set the variable to one of the values the message lists.",
  },
  HAMUR_W2008: {
    title: "The server makes an app key for this process",
    message: "HAMUR_KEY is not set; using a key for this process: sealed values do not survive a restart",
    cause:
      "`HAMUR_KEY` is not set, so Hamur makes a key for this process. Sealed values (sessions, signed cookies) do not survive a restart.",
    fix: "Set `HAMUR_KEY` to a secret of your own.",
  },
  HAMUR_W2009: {
    title: "A set-cookie arrives after the response was sent",
    message: "set-cookie from {method} {url} arrived after the response was sent; it was dropped",
    cause:
      "A server-side request made while the page rendered returned a `set-cookie` after the response was sent. The cookie is dropped.",
    fix: "Set the cookie before the response starts, or in a request of the browser.",
  },
  HAMUR_W2010: {
    title: "Several loaders prime one key",
    cause: "In dev, two loaders primed one `useAsyncData` key. The message names the key.",
    fix: "Prime a key in one loader.",
    retired: true,
  },
  HAMUR_W2011: {
    title: "The payload holds a private runtime config value",
    message: "the payload of {path} holds the value of {key}: a read returns what the browser may see",
    cause: "In dev, the payload of a page holds the value of a private `runtimeConfig` key. The browser can see it.",
    fix: "Do not return the value from a read. Keep secrets in the private part of `runtimeConfig`.",
  },
  HAMUR_W2012: {
    title: "A signed cookie is read after the response started streaming",
    message:
      "useCookie({name}, {{ signed: true }}) was read after the response started streaming on {path}; its value is not in the payload, so the client reads it as absent",
    cause:
      "`useCookie(name, { signed: true })` was read after the response started to stream. Its value is not in the payload, so the client reads it as absent.",
    fix: "Read the cookie before the first chunk, in a component that renders before it or in a plugin.",
  },
  HAMUR_W2013: {
    title: "A status or header is set after the response headers are final",
    message: "{message} on {path}; ignored",
    cause:
      "In dev, a component set the response status or a response header after the document's headers were final. It is ignored.",
    fix: "Set the status or header in a component that renders before the first chunk, in a read's handler or in middleware.",
  },
  HAMUR_W2014: {
    title: "A parallel route slot has no page for the path and no default",
    message: "slot @{name} of {page} has no page for {path} and no default.<ext>; it renders nothing",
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
    message: '{name} is "data-only" on the script-free page {path}, where no client renders it; it renders in full',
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
    message:
      "redirect({to}) from useAsyncData after the response started streaming on {path}; the browser follows it after hydration",
    cause:
      "A `useAsyncData` handler redirected after the response had started streaming. The browser follows the redirect after hydration.",
    fix: "Redirect before the response starts, in a read or in middleware.",
  },
  HAMUR_W2019: {
    title: "Island pages do not hydrate under hamur dev",
    message: "island pages do not hydrate under hamur dev yet; {path} shows its islands' server HTML",
    cause: "Under `hamur dev`, an island page does not hydrate, and shows the islands' server HTML.",
    fix: "Use `hamur build` and `hamur preview` to test the islands.",
    retired: true,
  },
  HAMUR_W2020: {
    title: "A load with blocking = false redirects or sets the status",
    message: "load of {file} has blocking = false and cannot redirect or set the status",
    cause: "A load with `blocking = false` redirected or set the status. The response was already sent.",
    fix: "Use a blocking load for a redirect or a status.",
    retired: true,
  },
  HAMUR_W2021: {
    title: "A static page reads the request",
    cause:
      "A page that is prerendered (or static) reads the request: a cookie, a header, the session or the client address. A static page cannot read the request.",
    fix: "Read it on a page that is not static, or in a handler.",
  },
  HAMUR_W2022: {
    title: "A page has an inline script that the hash policy does not allow",
    message:
      "{path} has an inline <script> that the hash policy does not allow (Hamur and the adapter did not write it); move it to a file or into useHead",
    cause:
      "A page has an inline `<script>` that the hash policy of `server.csp` does not allow. Hamur and the adapter did not write it.",
    fix: "Move the script to a file, or into `useHead`.",
  },
  HAMUR_W2023: {
    title: "defineServer fetch never calls a stage the app configures",
    message: "defineServer fetch never calls {stage}(); {ignored}",
    cause:
      "`defineServer`'s `fetch` takes control of the app and does not call a stage the app configures, such as `routeRules()` or `pages()`, so the stage does nothing.",
    fix: "Call the stage from `fetch`, or remove what configures it.",
  },
  HAMUR_W2024: {
    title: "Cache tags pass the platform's limit",
    message: "Cache tags of {path} pass the {runtime} limit of {limit}; the last {cut} are not sent",
    cause: "The cache tags of a page pass the limit of the platform. The last ones are not sent.",
    fix: "Use fewer tags.",
  },
  HAMUR_W2025: {
    title: "A route rule's cache-control is ignored on a page with a CSP nonce",
    message:
      "Route rule headers.cache-control is ignored on {path}: the page carries a CSP nonce and answers cache-control: no-store",
    cause:
      "A route rule sets `headers.cache-control` for a page that carries a CSP nonce. The page answers `cache-control: no-store` and the rule is ignored.",
    fix: "Remove the header from the rule, or serve the page without a nonce.",
  },
  HAMUR_W2026: {
    title: "rateLimit sees a request without a client address",
    message: 'rateLimit: a request has no client address; counting it under "unknown" (set server.requestIP)',
    cause: '`rateLimit` got a request with no client address, and counts it under `"unknown"`.',
    fix: "Set `server.requestIP`, as the message says.",
  },
  HAMUR_W2027: {
    title: "ipRestriction cannot read a request's client address",
    message: "ipRestriction: {problem}; refusing it{hint}",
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
    message: "{label} {part} schema {problem}; documented as {{}}",
    cause:
      "The OpenAPI document needs a JSON Schema for a schema of a handler, and the schema library gives none (`~standard.jsonSchema` is missing, returns no object, or throws). The part is documented as `{}`.",
    fix: "Use a schema library that supports `~standard.jsonSchema`.",
  },
  HAMUR_W2030: {
    title: "An operationId is used more than once",
    message: 'operationId "{id}" is used more than once; {method} {path} gets "{id}_{count}"',
    cause: "Two operations have the same `operationId`. The later ones get a number.",
    fix: "Give each operation its own `operationId`.",
  },
  HAMUR_W2031: {
    title: "A route documented in OpenAPI answers every method",
    message: "{path} answers every method; documented as get, give it a method",
    cause: "A route in the OpenAPI document answers every method, and the document lists it as `get`.",
    fix: "Give the route a `method`.",
  },
  HAMUR_W2032: {
    title: "A storage driver's increment is not atomic across instances",
    message: "increment on {names} is not atomic across instances",
    cause:
      "The driver has no atomic increment, so Hamur reads, adds and writes the value in this process; two server instances can lose a count between them.",
    fix: "Use a driver that is atomic, or accept the limit.",
  },
  HAMUR_W2033: {
    title: "A storage mount is in memory on a preset that does not keep it",
    message: "storage {quoted} is in memory on {preset}; configure storage.{name}",
    cause: "A storage mount is in memory on a preset that does not keep memory between requests.",
    fix: "Configure the mount in `storage.<name>`.",
  },
  HAMUR_W2034: {
    title: "event.context.nonce is not a valid nonce",
    message: "event.context.nonce is not a base64 string of at least 22 characters; no nonce is written",
    cause: "`event.context.nonce` is not a base64 string of at least 22 characters, so no nonce is written.",
    fix: "Set a longer base64 nonce, or leave the nonce to Hamur.",
  },
  HAMUR_W2035: {
    title: "CSRF protection runs on plain http",
    message: "CSRF protection on plain http: a sibling subdomain can plant the cookie; use https",
    cause: "CSRF protection runs on plain `http`, where a sibling subdomain can plant the cookie.",
    fix: "Use `https`.",
  },
  HAMUR_W2036: {
    title: "server.syncedState has no syncedState:access hook",
    message: "server.syncedState has no syncedState:access hook: every client may read and write every room",
    cause:
      "`server.syncedState` is on and no `syncedState:access` hook is registered, so every client may read and write every room.",
    fix: "Add a hook for `syncedState:access`.",
  },
  HAMUR_W2037: {
    title: "server.logOtlp has no endpoint",
    message: "server.logOtlp has no endpoint; set server.logOtlp.endpoint or OTEL_EXPORTER_OTLP_LOGS_ENDPOINT",
    cause: "`server.logOtlp` is on, and no endpoint is set.",
    fix: "Set `server.logOtlp.endpoint` or `OTEL_EXPORTER_OTLP_LOGS_ENDPOINT`.",
  },
  HAMUR_W2038: {
    title: "An OTLP protocol other than http/json is set",
    message: '{signal}: OTLP protocol "{protocol}" is not supported; Hamur sends http/json',
    cause: "An OTLP protocol other than `http/json` is set. Hamur sends `http/json`.",
    fix: "Use `http/json`.",
  },
  HAMUR_W2039: {
    title: "An OTLP header is not valid",
    message: '{signal}: OTLP header "{name}" is not valid and was left out',
    cause: "An OTLP header name or value is not valid and is left out.",
    fix: "Fix the header.",
  },
  HAMUR_W2040: {
    title: "The Prometheus metrics endpoint has no token",
    message:
      "metrics: the Prometheus endpoint {path} answers 404 until it has a token; set server.metrics.prometheus.token or HAMUR_METRICS_TOKEN, or token: false to make it public",
    cause: "The Prometheus metrics endpoint has no token, so it answers 404.",
    fix: "Set `server.metrics.prometheus.token` or `HAMUR_METRICS_TOKEN`, or set `token: false` to make it public.",
  },
  HAMUR_W2041: {
    title: "A WebSocket peer context is above Cloudflare's attachment size",
    message:
      "peer context of {route} is above Cloudflare's 2048-byte socket attachment; it is not kept across hibernation",
    cause:
      "A WebSocket peer's context is larger than Cloudflare's 2048-byte socket attachment, so it is not kept across hibernation.",
    fix: "Keep less data in the peer's context.",
  },
  HAMUR_W2042: {
    title: "Vercel Deployment Protection blocks the ISR revalidation",
    message:
      "the ISR revalidation of {url} answered 401: Vercel Deployment Protection blocks VERCEL_URL; enable Protection Bypass for Automation so Vercel sets VERCEL_AUTOMATION_BYPASS_SECRET",
    cause: "The ISR revalidation request answered 401 because Vercel Deployment Protection blocks `VERCEL_URL`.",
    fix: "Enable Protection Bypass for Automation, so Vercel sets `VERCEL_AUTOMATION_BYPASS_SECRET`.",
  },
  HAMUR_W2043: {
    title: "revalidatePath needs server.cdnPurge.vercel to reach Vercel's ISR cache",
    message: "revalidatePath({path}, {type}) reaches Vercel's ISR cache only with server.cdnPurge.vercel",
    cause:
      "`revalidatePath` is called on the Vercel preset and `server.cdnPurge.vercel` is not set, so it does not reach Vercel's ISR cache.",
    fix: "Set `server.cdnPurge.vercel`.",
  },
  HAMUR_W2044: {
    title: "A route rule's basicAuth password is a literal in the config",
    message:
      'Route rule {pattern} basicAuth.password is a literal in the config file, which ends up in the repository; use env("NAME")',
    cause: "A route rule's `basicAuth.password` is a string in the config file, which ends up in the repository.",
    fix: 'Declare the variable in `app/env.ts`, write `env("NAME")` and set the secret in the environment.',
  },
  HAMUR_W2045: {
    title: "A route rule does not protect files the platform serves itself",
    message: "Route rule {pattern} {key} does not protect files the {platform} platform serves itself",
    cause: "A route rule with `basicAuth` or `ipRestriction` does not protect the files the platform serves itself.",
    fix: "Serve the files through the app, or protect them on the platform.",
    retired: true,
  },
  HAMUR_W2046: {
    title: "A route rule's rateLimit is ignored on the static preset",
    message: "Route rule {pattern} rateLimit is ignored on the static preset",
    cause: "A route rule sets `rateLimit` and the preset is `static`, which has no server.",
    fix: "Remove the rule, or use a server preset.",
  },
  HAMUR_W2047: {
    title: "A route rule's function is ignored on the preset",
    message: "Route rule {pattern} function is ignored on the {preset} preset{detail}",
    cause: "A route rule sets `function` and the preset does not read it.",
    fix: "Remove it, or use a preset that reads it.",
  },
  HAMUR_W2048: {
    title: "rateLimit counts in memory on a platform with many instances",
    message: "rateLimit counts in memory on the {platform} preset: {alone}; mount storage.ratelimit on a shared driver",
    cause: "`rateLimit` counts in memory on a platform that runs many instances, so each counts alone.",
    fix: "Mount `storage.ratelimit` on a shared driver.",
  },
  HAMUR_W2049: {
    title: "A route rule's bodyLimit is above Vercel's request body limit",
    message: "bodyLimit on {pattern} is above Vercel's 4.5 MB request body limit",
    cause: "A route rule's `bodyLimit` is above Vercel's 4.5 MB request body limit.",
    fix: "Use a limit of 4.5 MB or less.",
  },
  HAMUR_W2050: {
    title: "A route rule's timeout is at or above the platform's function duration",
    message:
      "Route rule {pattern} timeout {timeout} is at or above the {platform} function's {duration} s duration; the platform ends the function first",
    cause:
      "A route rule's `timeout` is at or above the duration of the platform's function. The platform ends the function first.",
    fix: "Use a shorter `timeout`.",
  },
  HAMUR_W2051: {
    title: "A websocket option is not an object literal the build can read",
    message:
      "websocket of {path} ({label}) is not an object literal the build can read; connectWebSocket treats it as raw frames: write schema in the literal",
    cause:
      "The `websocket` option of a handler is not an object literal the build can read, so `connectWebSocket` treats the handler as raw frames.",
    fix: "Write `websocket` as an object literal with `schema`.",
  },
  HAMUR_W2052: {
    title: "websocket options are ignored on the cloudflare preset",
    message: "websocket {options} of {path} ({label}) {are} ignored on the cloudflare preset: workerd decides {them}",
    cause: "Options of `websocket` are ignored on the `cloudflare` preset, where workerd decides them.",
    fix: "Remove the options.",
  },
  HAMUR_W2053: {
    title: "HAMUR_ISR_BYPASS_TOKEN is not set",
    message:
      "HAMUR_ISR_BYPASS_TOKEN is not set; this build generated one, so only its own functions can revalidate its ISR pages",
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
    message: "useDraftMode needs a server preset; the static preset supports preview mode only",
    cause: "The app uses `useDraftMode` and the preset is `static`.",
    fix: "Use a server preset. The static preset supports preview mode only.",
  },
  HAMUR_W2056: {
    title: "The static preset drops site.tenants",
    message: "site.tenants needs a server preset; the static preset serves every host with site.url",
    cause: "`site.tenants` is set and the preset is `static`.",
    fix: "Use a server preset.",
  },
  HAMUR_W2057: {
    title: "The static preset drops what only a server answers",
    message: "The static preset serves files only; these are dropped:\n  {dropped}",
    cause:
      "The preset is `static`, and the app has server routes, middleware or rules only a server applies. The static preset serves files only and drops them.",
    fix: "Use a server preset, or remove what is dropped.",
  },
  HAMUR_W2058: {
    title: "compatibility_date is older than Hamur's minimum",
    message: "compatibility_date {given} is older than Hamur's minimum {minimum}; using {minimum}",
    cause: "`compatibility_date` in the wrangler config is older than Hamur's minimum, so Hamur uses the minimum.",
    fix: "Raise `compatibility_date`.",
  },
  HAMUR_W2059: {
    title: "A storage mount's Cloudflare binding has no id",
    message:
      "storage mount {mount} uses the {driver} binding {binding}, which has no id and is not in the app's wrangler config; set cloudflare.bindings.{name}.id or env {variable}, or add a {resource} entry with binding {binding}",
    cause: "A storage mount uses a Cloudflare binding that has no id, and is not in the app's wrangler config.",
    fix: "Set `cloudflare.bindings.<binding>.id` or its environment variable, or add the resource to the wrangler config.",
  },
  HAMUR_W2060: {
    title: "The cloudflare preset replaces assets keys of the app's wrangler config",
    message: "assets.{key} {value} {outcome}",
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
    message:
      "Route rule {key} rewrite is not written: a Vercel route cannot carry it, and the vercel-static preset has no function to answer it",
    cause:
      "A route rule's `rewrite` cannot be a Vercel route: its target has a query or a param the key does not capture, an access rule may cover its paths or its target, or another rule of the same paths cannot be written. `vercel-static` has no function to answer it.",
    fix: "Write the target as an app path that uses only the key's `**` and params, use a server preset, or remove the rewrite.",
  },
  HAMUR_W2064: {
    title: "A route rule's redirect cannot be written as a Vercel route",
    message: "Route rule {key} redirect is not written: a Vercel route cannot fill a :param in {redirect}",
    cause: "A route rule's `redirect` has a `:param` Vercel's route format cannot fill.",
    fix: "Write the redirect without a param.",
  },
  HAMUR_W2065: {
    title: "The redirects file is not written on vercel-static",
    message: "The redirects file is not written to config.json: the vercel-static preset has no function to answer it",
    cause: "The redirects file is not written to `config.json`, since `vercel-static` has no function to answer it.",
    fix: "Use a server preset, or write the redirects in `vercel.json` yourself.",
  },
  HAMUR_W2066: {
    title: "Vercel Queues is a beta feature",
    message: "Vercel Queues is a beta feature",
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
    message:
      "_redirects leaves out the redirects that basicAuth or ipRestriction may cover, since the {platform} platform answers _redirects before the function checks access; the function answers them: {held}",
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
    message:
      'function.runtime "edge" is not read on the netlify preset (route rules {patterns}); use --preset netlify-edge',
    cause: '`function.runtime: "edge"` is set on the `netlify` preset, which does not read it.',
    fix: "Use `--preset netlify-edge`.",
  },
  HAMUR_W2072: {
    title: "function.maxDuration is set on the netlify preset",
    message: "function.maxDuration is not read on the netlify preset (route rule {pattern})",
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
    message:
      "Azure Static Web Apps runs the API on Node 22, below Hamur's Node 24; the build targets Node 22 APIs only",
    cause: "Azure Static Web Apps runs the API on Node 22, below Hamur's Node 24.",
    fix: "Use Node 22 APIs only.",
    retired: true,
  },
  HAMUR_W2076: {
    title: "tasks.queue is set on a preset that does not read it",
    message: "{option} is {verb} on the {presets} only",
    cause:
      "`tasks.queue` is set on a preset that does not read it. Only `cloudflare` and `vercel` do, and `binding` is read on `cloudflare` only.",
    fix: "Use one of those presets, or remove the option.",
  },
  HAMUR_W2077: {
    title: "server.cdnPurge names a host other than the preset's",
    message: "server.cdnPurge.{host} is read by the {host} preset only",
    cause:
      "Each preset reads only the `server.cdnPurge` entry of its own host, so an entry for another host is never used by this build.",
    fix: "Set the host of the preset.",
  },
  HAMUR_W2078: {
    title: "A server.cdnPurge token is a literal string",
    message:
      'server.cdnPurge.{host}.token is a literal string, which the build writes into the server output; use env("NAME") to read it at server start',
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
    message: "{option} is read by the {presets} only",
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
    message:
      "server.http3 needs TLS and server.https is not set; the server starts only with HAMUR_SSL_KEY and HAMUR_SSL_CERT set",
    cause:
      "`server.http3` is `true`, `server.https` is not set, and the build's environment does not hold both `HAMUR_SSL_KEY` and `HAMUR_SSL_CERT`. The host of the server may still supply them.",
    fix: "Set `server.https`, or set `HAMUR_SSL_KEY` and `HAMUR_SSL_CERT` where the server runs.",
  },
  HAMUR_E2084: {
    title: "HTTP/3 is on and the server has no TLS",
    message: "HTTP/3 needs TLS; set server.https, or HAMUR_SSL_KEY and HAMUR_SSL_CERT",
    cause:
      "`server.http3` or `HAMUR_HTTP3` turns HTTP/3 on for the `bun` or `bun-compile` server, which serves QUIC only over TLS, and neither `server.https` nor the `HAMUR_SSL_KEY` and `HAMUR_SSL_CERT` pair is set.",
    fix: "Set `server.https`, or `HAMUR_SSL_KEY` and `HAMUR_SSL_CERT`, or turn HTTP/3 off.",
  },
  HAMUR_E2085: {
    title: "HTTP/3 is on and the server listens on a Unix socket",
    message:
      "HTTP/3 listens on UDP and cannot serve a Unix socket; remove HAMUR_UNIX_SOCKET and server.unix, or turn HTTP/3 off",
    cause: "`server.http3` or `HAMUR_HTTP3` turns HTTP/3 on and `HAMUR_UNIX_SOCKET` is set; HTTP/3 needs a UDP port.",
    fix: "Remove `HAMUR_UNIX_SOCKET`, or turn HTTP/3 off.",
  },
  HAMUR_E2086: {
    title: "Node is older than the server supports",
    message: "This server needs Node {major} or newer; this is Node {version}",
    cause:
      "The server runs under a Node older than the minimum. A node server exits before it listens; a function on AWS Lambda, Azure, Netlify or Vercel throws this as it loads.",
    fix: "Run the server with Node 26 or newer, or build with a preset for the platform the server runs on.",
  },
  HAMUR_W2087: {
    title: "The server output is larger than the preset's platform takes",
    message: "The server output is {size}; {preset} takes at most {limit} ({source}). Largest files: {five}",
    cause:
      "The files the build wrote for the server, measured as the platform measures them (the file sizes, or their gzip sizes), add up to more than the preset's platform deploys. The message names the limit, the page that states it and the five largest files.",
    fix: "Make the largest files smaller: split or drop a dependency, leave out assets the server reads, or turn off source maps. Or deploy on a preset whose platform takes more.",
  },
  HAMUR_W2088: {
    title: "A cached render reads what the cache fork drops",
    message:
      "{pattern} read {what} in a cached render, which drops it; list it in {rule} or read it outside the cached render",
    cause:
      "A route rule that caches its answers (`cache`, `swr` or `isr`) renders on a fork of the request that carries only the headers `cache.varies` lists, so a read of the cookie, another header, the session, the client address, the user agent or the geolocation answers nothing and every visitor gets the same answer.",
    fix: "List the header in `cache.varies`, or read it outside the cached render.",
  },
  HAMUR_E2089: {
    title: "A middleware list holds something defineMiddleware did not make",
    message: "{entry} of {owner} must be {expected}",
    cause:
      "An entry of `middleware` of a handler or of `defineServer`, or of a `handlerMiddleware` list, is not the value `defineMiddleware` returns.",
    fix: "Make each entry with `defineMiddleware`, or with `{ route, handler }` in the `middleware` of `defineServer`.",
  },
  HAMUR_E2090: {
    title: "An option that takes a schema is given something that is not a Standard Schema",
    message: "{what} must be a Standard Schema",
    cause:
      "`output` or an entry of `errors` of `defineHandler`, the `propsSchema` of a server component, or a key of `websocket.schema`, has no `~standard.validate` function.",
    fix: "Pass a schema from a library that implements Standard Schema, such as Valibot, Zod or ArkType.",
  },
  HAMUR_E2091: {
    title: "A handler option needs a method the handler does not have",
    message: '{option} needs method "{method}"',
    cause:
      "`cache`, `prerender`, `batch`, `jsonRpc`, `mcp`, `live` or `websocket` is set on a handler whose `method` is not the one that option answers.",
    fix: "Set `method` to the one the message names, or remove the option.",
  },
  HAMUR_E2092: {
    title: "Two options of a handler cannot be used together",
    message: "{option} cannot be used with {others}: {reason}",
    cause:
      "A `defineHandler` call sets two options that exclude each other, because one of them stores, checks or answers what the other would produce. The message names the pair and why.",
    fix: "Remove one of the two options.",
  },
  HAMUR_E2093: {
    title: "A handler option needs a route",
    message: "{option} needs {route}",
    cause: "`status`, `events`, `jsonRpc`, `mcp` or `websocket` is set on a handler that has no `route`.",
    fix: "Give the handler a `route`, or remove the option.",
  },
  HAMUR_E2094: {
    title: "A handler's timeout is not a number of seconds",
    message: "timeout must be a number of seconds above 0 and at most 86400",
    cause: "The `timeout` of a handler is not a number above 0 and at most 86400 (one day).",
    fix: "Set `timeout` to a number of seconds from just above 0 to 86400.",
  },
  HAMUR_E2095: {
    title: "A handler's status is not a success status",
    message: "status must be an integer from 200 to 299",
    cause: "The `status` of a handler with a `route` is not an integer from 200 to 299.",
    fix: "Set `status` to a 2xx status. A handler answers an error by throwing `createError`.",
  },
  HAMUR_E2096: {
    title: "A handler's errors option is not an object of statuses to schemas",
    message: "{subject} must be {expected}",
    cause:
      "`errors` of a handler is not an object, or a key of it is not an integer status from 400 to 599 written without a sign, a leading zero or an exponent.",
    fix: "Write `errors` as an object whose keys are error statuses and whose values are Standard Schemas.",
  },
  HAMUR_E2097: {
    title: "A handler is called outside a request",
    message: "{handler} {how} outside a request; {fix}",
    cause:
      "Code on the server called a handler where no request is running, such as module scope, a timer or a task, and passed no `event`.",
    fix: "Call the handler inside a request, or pass `{ event }`. In a task, move the shared code into a function both import.",
  },
  HAMUR_E2098: {
    title: "The methods of jsonRpc are not handlers",
    message: "jsonRpc {subject} must be {kind} made with defineHandler",
    cause: "`jsonRpc.methods` is not an object, or one of its values is not a handler made with `defineHandler`.",
    fix: "Make `jsonRpc.methods` an object whose values are made with `defineHandler`.",
  },
  HAMUR_E2099: {
    title: "The maxBatchSize of jsonRpc is not a positive integer",
    message: "jsonRpc maxBatchSize must be a positive integer (got {value})",
    cause: "`jsonRpc.maxBatchSize` is set to something other than a positive integer.",
    fix: "Set `maxBatchSize` to a positive integer, or remove it for the default.",
  },
  HAMUR_E2100: {
    title: "A live handler is not an async generator function",
    message: "live needs handler to be an async generator function (async function*)",
    cause: "A handler with `live` has a `handler` that is not an `async function*`.",
    fix: "Write the handler as `async function*` and `yield` each value.",
  },
  HAMUR_E2101: {
    title: "A handler has no endpoint to give",
    message:
      "{handler} has no endpoint: nothing in the client build reaches it. Import it from client code or give it a route",
    cause:
      "Code reads the `url` of a handler that no client code imports and that has no `route`, so the build wrote no endpoint for it.",
    fix: "Import the handler from client code, or give it a `route`.",
  },
  HAMUR_E2102: {
    title: "A handler returned a value its output schema refuses",
    message: "{handler} returned a value its output schema refuses: {issue} at {path}",
    cause:
      "The value a handler returned does not pass its `output` schema. The caller sees a plain 500 and the log has the message.",
    fix: "Return a value the `output` schema accepts, or change the schema.",
  },
  HAMUR_E2103: {
    title: "A middleware calls next() more than once",
    message: "next() called more than once",
    cause: "A middleware of a handler or of `defineServer` called `next()` a second time for one request.",
    fix: "Call `next()` once, and return or await its answer.",
  },
  HAMUR_E2104: {
    title: "A batch handler returned the wrong number of results",
    message: "Batch function {handler} returned {count} results for {inputs} inputs",
    cause: "A handler with `batch` returned something other than an array with one result for each input it was given.",
    fix: "Return an array of the same length as its inputs, in the same order.",
  },
  HAMUR_E2105: {
    title: "A server handler file does not export a defineHandler value",
    message: "{name} is not defined with defineHandler",
    cause:
      "The server loaded the module of a handler or server route and what it exports is not a value made with `defineHandler`.",
    fix: "Export the handler as `export const name = defineHandler({ … })`, or as the default export of a route file.",
  },
  HAMUR_E2106: {
    title: "The adapter cannot render an island",
    message: "The {adapter} adapter exports no renderComponent from its server entry, which {needs} need",
    cause:
      "The app has an island page, or a foreign island with children, and its adapter's server entry does not export `renderComponent`.",
    fix: "Use an adapter that renders islands, or make the page without islands.",
  },
  HAMUR_E2107: {
    title: "A headers function sets a cookie",
    message: "headers() of {file} returned set-cookie; set a cookie with setCookie in the handler",
    cause: "The `headers` export of a page, layout or error page returned a `set-cookie` header.",
    fix: "Remove `set-cookie` from `headers`; set the cookie with `setCookie` in a handler or a load.",
    retired: true,
  },
  HAMUR_E2108: {
    title: "A static page reads the request and the prerender fails",
    message: "{file} reads {what}; a static page cannot read the request{at}",
    cause:
      "A page with `ensureStatic` reads a cookie, a header, the session or the client address while the prerender runs its reads, where no visitor's request exists.",
    fix: "Move the read to a page that is rendered per request, or remove `ensureStatic` from the route rule.",
  },
  HAMUR_E2109: {
    title: "A rewrite points outside the app's base URL",
    message: "rewrite target {path} resolves outside app.baseURL {baseURL}",
    cause:
      "The `rewrite` of a route rule, or the path a rewrite hands to the server, resolves to another origin or to a path outside `app.baseURL`.",
    fix: "Rewrite to a path under `app.baseURL`; to send the visitor elsewhere, use a redirect.",
  },
  HAMUR_E2110: {
    title: "A stage of the pipeline ran twice for one request",
    message: "{stage}() ran twice for one request",
    cause: "The `fetch` of `defineServer` called one stage of the default pipeline a second time for one request.",
    fix: "Call each stage at most once.",
  },
  HAMUR_E2111: {
    title: "The fetch of defineServer did not answer a Response",
    message: "defineServer fetch must answer a Response (got {type})",
    cause: "The `fetch` function of `defineServer` returned something other than a `Response`.",
    fix: "Return a `Response`, or the answer of a stage of the pipeline.",
  },
  HAMUR_E2112: {
    title: "A plugins entry of defineServer is not a plugin",
    message: "plugins[{index}] of {file} must be a function from definePlugin (got {type})",
    cause: "An entry of `plugins` of `defineServer` is not the function `definePlugin` returns.",
    fix: "Make each entry with `definePlugin`.",
  },
  HAMUR_E2113: {
    title: "A middleware with a client part is listed in middleware of defineServer",
    message:
      "{file}: middleware[{index}] has a client part, which a request list never runs; list it in handlerMiddleware",
    cause:
      "An entry of `middleware` of `defineServer` was made with a `client` part, which only a handler's call from the browser runs.",
    fix: "List the middleware in `handlerMiddleware`, or remove its `client` part.",
  },
  HAMUR_E2114: {
    title: "The error, render or fetch of defineServer is not a function",
    message: "{option} of {file} must be {expected} (got {type})",
    cause: "`error`, `render` or `fetch` of `defineServer` is set to a value that is not a function.",
    fix: "Make `error` with `defineErrorHandler`, `render` with `defineRenderHandler`, and `fetch` with `pipeline(…)` or a function of `(request, ctx)`.",
  },
  HAMUR_E2115: {
    title: "A new URL() asset has no file for its name",
    message: "Unknown asset for new URL(): {key}",
    cause:
      "A `new URL()` whose path is built from a variable is given a name that no file the path can match has, so the build wrote no asset for it.",
    fix: "Use a name of a file the pattern matches, or add the file.",
  },
  HAMUR_E2116: {
    title: "The page has no root element for the app",
    message: "Hamur root element #{id} not found; check app.rootId",
    cause:
      "The HTML the client runs on has no element with the id `app.rootId`, because a custom document, a proxy or a script removed or renamed it.",
    fix: "Keep an element with the id `app.rootId` in the document, or set `app.rootId` to the id it has.",
  },
  HAMUR_E2117: {
    title: "refresh() is called with a handler that is not a GET",
    message: "refresh() takes a GET handler; {handler} is {method}",
    cause: "`refresh` primes the answer of a read, and the handler it was given has another method.",
    fix: "Pass a handler whose `method` is `GET`.",
  },
  HAMUR_E2118: {
    title: "A page's meta.ssr is not a rendering mode",
    message: "meta.ssr of {page} must {rule} (got {value})",
    cause:
      '`meta.ssr` of a page is a value other than `true`, `false`, `"data-only"` or a function, or the function returned one of those other values or a promise.',
    fix: 'Set `meta.ssr` to `true`, `false` or `"data-only"`, or to a function that returns one of them synchronously.',
  },
  HAMUR_E2119: {
    title: "HAMUR_APP_BASE_URL is not a path",
    message: '{name} must be a path such as "/docs/" (got {value})',
    cause:
      "`HAMUR_APP_BASE_URL` is set when `experimental.runtimeBaseURL` is on and is not an absolute path: it has no leading `/`, starts with `//`, or holds `?`, `#` or `\\`.",
    fix: 'Set it to a path such as `"/docs/"`, or unset it to use `app.baseURL`.',
  },
  HAMUR_E2120: {
    title: "HAMUR_ORIGIN is not an origin",
    message: '{name} must be an origin such as "https://example.com" (got {value})',
    cause:
      "`HAMUR_ORIGIN` is set to something that is not a scheme and host, such as a path or a value without `https://`.",
    fix: 'Set it to an origin such as `"https://example.com"`, or unset it to use `app.origin`.',
  },
  HAMUR_E2121: {
    title: "HAMUR_APP_CDN_URL is not an absolute URL",
    message: '{name} must be an absolute URL such as "https://cdn.example.com/" (got {value})',
    cause: "`HAMUR_APP_CDN_URL` is set to something that is not an absolute `http` or `https` URL.",
    fix: 'Set it to a URL such as `"https://cdn.example.com/"`, set it to an empty string for no CDN, or unset it to use `app.cdnURL`.',
  },
  HAMUR_E2122: {
    title: "A prerendered page's file is missing beside a server bundle that left the page out",
    message:
      "{path} is a prerendered page whose file this server could not read; its code is not in this server bundle. Deploy .output/public with .output/server",
    cause:
      "The build served this page as its prerendered file only, so the server bundle holds no code to render it, and the server found no file for its URL: `.output/public` and `.output/server` come from different builds, or the public files were not deployed.",
    fix: "Deploy `.output/public` and `.output/server` of the same build together.",
  },
  HAMUR_W2123: {
    title: "The server's source maps are larger than Cloudflare takes",
    message:
      "The server source maps are {size} Cloudflare takes ({source}); wrangler.json sets upload_source_maps to false so the deploy is not refused. {advice}",
    cause:
      "Wrangler uploads the source maps of the Worker beside it, and Cloudflare refuses a version whose maps are over 60 MiB encoded or 15 MiB gzipped. The server build wrote maps past that, so the cloudflare preset writes `upload_source_maps: false` into `.output/wrangler.json`; the Worker deploys and an uncaught exception names the bundle instead of the source. Maps written with `build.sourcemap.serverSources` set to `true` hold the full text of every source file, about three quarters of their size.",
    fix: 'Set `build.sourcemap.serverSources` to `false` (the default) to write the maps without the sources, set `build.sourcemap.server` to `"none"`, make the server bundle smaller, or set `upload_source_maps` in your own wrangler config, which the build keeps as written.',
  },
  HAMUR_W2124: {
    title: "Server source maps are asked for on a preset that deploys none",
    message: "{setting} is {value}, but {deployer} deploys no server source maps; none are written",
    cause:
      "`build.sourcemap.server` (or `serverSources`, or a `build.sourcemap` string) asks for server source maps, and the preset's deployed output cannot hold them: its copy of the server leaves them out, or it deploys no server. The build writes none.",
    fix: 'Remove `build.sourcemap.server` for this preset, or set it to `"none"`. To publish the client maps alone, set `build.sourcemap` to `{ client: "linked" }`.',
  },
  HAMUR_E2125: {
    title: "A length or limit of a std schema is not a number it takes",
    message: "std.{builder} {option} must be {kind} (got {value})",
    cause:
      "The `min` or `max` of `std.string` or `std.array` is not a whole number of 0 or more, or the `min` or `max` of `std.number` or `std.integer` is not a finite number.",
    fix: "Give a whole number of 0 or more for a length or an item count, and a finite number for `std.number` and `std.integer`.",
  },
  HAMUR_E2126: {
    title: "The pattern of std.string cannot be used",
    message: "std.string pattern must {rule}",
    cause:
      "The `pattern` of `std.string` is not a `RegExp`, or it has the `g` or `y` flag: a stateful `RegExp` would answer differently on each call.",
    fix: "Give a `RegExp` without the `g` and `y` flags.",
  },
  HAMUR_E2127: {
    title: "std.literal or std.enum is given a value it does not take",
    message: "std.{builder} {rule}",
    cause:
      "`std.literal` takes a string, a finite number, a boolean or `null`; `std.enum` takes a non-empty list of strings or finite numbers.",
    fix: "Give `std.literal` one of those values and `std.enum` a list of strings or numbers with at least one value.",
  },
  HAMUR_E2128: {
    title: "std.object, std.array, std.optional or std.nullable is given something that is not a Standard Schema",
    message: "std.{builder} {rule}",
    cause:
      "The shape of `std.object` is not an object, a member of it is not a Standard Schema, or the schema given to `std.array`, `std.optional` or `std.nullable` is not one.",
    fix: "Pass an object of schemas to `std.object`, and a schema built by `std` or by another Standard Schema library to the others.",
  },
  HAMUR_E2129: {
    title: "A std schema is asked for a JSON Schema target it does not write",
    message: 'std: JSON Schema target "{target}" is not supported; use "{supported}"',
    cause:
      "`jsonSchema.input` or `jsonSchema.output` of a `std` schema was called with a target other than `draft-2020-12`.",
    fix: 'Call it with `{ target: "draft-2020-12" }`.',
  },
  HAMUR_E2130: {
    title: "The app's staticwebapp.config.json is not an object",
    message: "{file} must hold a JSON object",
    cause: "The `staticwebapp.config.json` of the app is valid JSON but not a JSON object.",
    fix: "Make the file a JSON object, or remove it.",
  },
  HAMUR_E2131: {
    title: "A preset name is not known",
    message: 'Unknown preset "{name}". Known: {known}',
    cause: "`preset` names something that is not a built-in preset, an alias or a preset module that was loaded.",
    fix: "Use a name from the list in the message, or the path of a preset module.",
  },
  HAMUR_E2132: {
    title: "wrangler.json has a compatibility_date that is not a date",
    message: "compatibility_date {given} in wrangler.json is not a YYYY-MM-DD date",
    cause:
      "The wrangler config of the app sets `compatibility_date` to something other than a string of the form `YYYY-MM-DD`.",
    fix: "Set `compatibility_date` to a date such as `2026-01-01`, or remove it to use the date the cloudflare preset writes.",
  },
  HAMUR_E2133: {
    title: "tasks.queue.name is not the queue the app's producer sends to",
    message:
      "tasks.queue.name is {name}, but the app's wrangler config sends the {binding} producer to queue {declared}; set tasks.queue.name to the same queue, or remove that producer",
    cause:
      "The wrangler config of the app already has a queue producer with the binding of `tasks.queue.binding`, and it sends to another queue than `tasks.queue.name`.",
    fix: "Set `tasks.queue.name` to the queue of that producer, or remove the producer from the wrangler config.",
  },
  HAMUR_E2134: {
    title: "tasks.queue.binding is a binding of the app's wrangler config already",
    message:
      "tasks.queue.binding {binding} is already the {taken} binding of the app's wrangler config; set tasks.queue.binding to another name",
    cause:
      "The binding name of `tasks.queue.binding` is used by another kind of binding in the wrangler config of the app.",
    fix: "Set `tasks.queue.binding` to a name that no binding of the wrangler config has.",
  },
  HAMUR_E2135: {
    title: "A Durable Object class needs a binding name the app's wrangler config uses",
    message:
      "defineServer exports {name} needs the binding {binding}, which the app's wrangler config uses for another binding; bind the class in durable_objects yourself",
    cause:
      "`defineServer` exports a Durable Object class, and the binding name the cloudflare preset gives it is the name of another binding in the wrangler config of the app.",
    fix: "Add a binding for the class to `durable_objects` in the wrangler config, under a name of your own.",
  },
  HAMUR_E2136: {
    title: "A Durable Object class has no migration",
    message:
      'defineServer exports {name} is a Durable Object with no migration in the app\'s wrangler config; add {{ "tag": "<tag>", "new_sqlite_classes": [{name}] }} to migrations',
    cause:
      "`defineServer` exports a Durable Object class, and the wrangler config of the app declares migrations that do not name it, so Cloudflare would refuse to create the object.",
    fix: "Add a migration with the class in `new_sqlite_classes` to `migrations` in the wrangler config.",
  },
  HAMUR_E2137: {
    title: "The binding of the WebSocket object is taken by the app's wrangler config",
    message:
      "the binding {binding} of the {class} object is taken by the app's wrangler config; rename the app's binding",
    cause:
      '`cloudflare.websocket` is `"durable"`, and the wrangler config of the app already uses the binding name of the object the preset writes for sockets.',
    fix: "Rename the binding of the app in the wrangler config.",
  },
  HAMUR_E2138: {
    title: "The WebSocket object has no migration",
    message:
      'the {class} object has no migration in the app\'s wrangler config, which declares its own; add {{ "tag": "{migration}", "new_sqlite_classes": ["{class}"] }} to migrations in its deploy order',
    cause:
      '`cloudflare.websocket` is `"durable"`, and the wrangler config of the app declares migrations of its own that do not name the object the preset writes for sockets.',
    fix: "Add the migration the message shows to `migrations` in the wrangler config, in the order you deploy them.",
  },
  HAMUR_E2139: {
    title: "A Cloudflare path pattern excludes paths a route rule protects",
    message:
      "{source} pattern {path} excludes paths that route rule {pattern} protects with {open}, which Cloudflare would then serve without the worker; narrow the pattern, or set {first}: false on that path",
    cause:
      "A path pattern that Cloudflare serves from assets alone covers paths that a route rule protects with `basicAuth` or `ipRestriction`, so those paths would be served without the check.",
    fix: "Narrow the pattern so it leaves the protected paths out, or turn the protection off for that path with the key the message names.",
    retired: true,
  },
  HAMUR_E2140: {
    title: "The app's staticwebapp.config.json is not valid JSON",
    message: "{file} is not valid JSON: {reason}",
    cause: "The `staticwebapp.config.json` of the app cannot be parsed as JSON.",
    fix: "Fix the JSON syntax of the file as the message says.",
  },
  HAMUR_E2141: {
    title: "staticwebapp.config.json is larger than Azure Static Web Apps takes",
    message:
      "{file} is {size} bytes; Azure Static Web Apps allows at most {limit} (20 KB); drop route rules or routes of the app's own file",
    cause:
      "The `staticwebapp.config.json` the azure preset writes, with the route rules and the routes of the app's own file, is over the 20 KB limit of Azure Static Web Apps.",
    fix: "Drop route rules, or routes of the app's own `staticwebapp.config.json`.",
  },
  HAMUR_E2142: {
    title: "The app's web.config has no configuration root",
    message: "{file} has <{root}> as its root element; expected <configuration>",
    cause: "The root element of the `web.config` of the app is not `configuration`.",
    fix: "Make `configuration` the root element of `web.config`.",
  },
  HAMUR_E2143: {
    title: "The Netlify config file is not a JSON object",
    message: "{path} is not a JSON object; fix or remove it so the build can add its images settings",
    cause:
      "`.netlify/v1/config.json` exists and holds something other than a JSON object, so the build cannot add `netlify.config.images` to it.",
    fix: "Fix the file so it is a JSON object, or remove it.",
  },
  HAMUR_E2144: {
    title: "gitlabPages.publicDir would overwrite a folder",
    message: "gitlabPages.publicDir would overwrite {what}; {advice}",
    cause:
      "`gitlabPages.publicDir` copies the output to `public/` of the app, and that folder is the app's own `public/` or a folder Hamur did not write.",
    fix: "Set `publicDir` in `hamur.config.ts` to another folder, or move or remove the folder.",
  },
  HAMUR_E2145: {
    title: "A cloudflarePages route entry is too long",
    message: "cloudflarePages.routes.{side} entry {rule} is {length} characters; Cloudflare allows {limit}",
    cause:
      "An entry of `cloudflarePages.routes.include` or `exclude` is longer than the 100 characters Cloudflare Pages allows.",
    fix: "Shorten the entry, or cover it with a shorter pattern.",
  },
  HAMUR_E2146: {
    title: "cloudflarePages.routes has more rules than Cloudflare takes",
    message: "cloudflarePages.routes has {count} rules; Cloudflare allows {limit} include and exclude rules together",
    cause: "`include` and `exclude` of `cloudflarePages.routes` hold more rules together than Cloudflare Pages allows.",
    fix: "Remove rules, or replace several with a pattern that covers them.",
  },
  HAMUR_E2147: {
    title: "cloudflarePages.routes would serve paths without the worker",
    message: "cloudflarePages.routes.{problem}",
    cause:
      "An entry of `cloudflarePages.routes.exclude` excludes paths that route rules need the worker for, or `cloudflarePages.routes.include` does not cover a path they need it for, so Pages would serve the path without the worker.",
    fix: "Narrow the `exclude` entry, or add an `include` entry that covers the path the message names.",
  },
  HAMUR_E2148: {
    title: "A route rule has a line break in a header or a target",
    message: "Route rule {what} {text} cannot contain a line break",
    cause:
      "A header name, a header value or a redirect target of a route rule has a line break, which would end its line in `_headers` or `_redirects`.",
    fix: "Remove the line break from the route rule.",
  },
  HAMUR_E2149: {
    title: "A route rule has white space where _headers or _redirects cannot",
    message: "{subject} cannot contain whitespace for {files}",
    cause:
      "A pattern or a redirect target of a route rule, or an entry of `redirects`, has white space, which separates the fields of a line in `_headers` and `_redirects`.",
    fix: "Remove the white space, or encode it as `%20`.",
  },
  HAMUR_E2150: {
    title: "A route rule target starts with a wildcard",
    message: "{kind} target {to} starts with **, so the request would choose the {chosen}; put a {before} before **",
    cause:
      "The target of a redirect or a proxy route rule starts with `**`, so the request's own path would decide where it goes.",
    fix: "Put a path or a host before `**` for a redirect, and a host before `**` for a proxy.",
  },
  HAMUR_E2151: {
    title: "HAMUR_ISR_BYPASS_TOKEN is too short",
    message: "HAMUR_ISR_BYPASS_TOKEN must be at least 32 characters (got {length})",
    cause:
      "`HAMUR_ISR_BYPASS_TOKEN` is set to a value of fewer than 32 characters, which is too easy to guess for the token that lets a request skip the ISR cache.",
    fix: "Set it to at least 32 random characters, or unset it so the build makes one.",
  },
  HAMUR_E2152: {
    title: "A Lambda handler is called with an event it does not take",
    message: "Unsupported {event}: expected {expected}",
    cause:
      "The function runs behind a trigger whose event the preset cannot read: the awsLambda preset takes API Gateway REST (v1), API Gateway HTTP API (v2) and Function URL events, and lambdaEdge takes CloudFront origin-request events.",
    fix: "Put the function behind a trigger of a kind the preset takes, or build for the preset that matches it.",
  },
  HAMUR_E2153: {
    title: "awsLambda.streaming runs where Lambda has no awslambda global",
    message: "awsLambda.streaming needs the awslambda global of Lambda's Node.js runtime, which is not present",
    cause:
      "`awsLambda.streaming` is on, and the function runs where the `awslambda` global of Lambda's Node.js runtime is not set, such as a local process or a runtime other than Node.js.",
    fix: "Run the function on Lambda's Node.js runtime, or turn `awsLambda.streaming` off.",
  },
  HAMUR_E2154: {
    title: "WebSocketPair is not defined where cloudflare WebSockets run",
    message: "WebSocketPair is not defined: cloudflare WebSockets run in workerd only",
    cause:
      "The code of the cloudflare preset opened a WebSocket in a runtime without `WebSocketPair`, which only workerd has.",
    fix: "Run the build of the cloudflare preset on workerd, with `wrangler dev` or on Cloudflare.",
  },
  HAMUR_E2155: {
    title: "A stateless Worker socket takes no topics",
    message:
      'WebSocket topics need cloudflare.websocket: "durable": a Worker cannot send to a socket that another request accepted',
    cause:
      '`subscribe`, `peer.publish` or `publish` was called on a socket of `cloudflare.websocket: "worker"`, and workerd lets only the request that accepted a socket send on it.',
    fix: 'Set `cloudflare.websocket` to `"durable"`, or leave topics out of a socket route.',
  },
  HAMUR_E2156: {
    title: "A WebSocket peer's topics are too large for a Cloudflare socket attachment",
    message:
      "WebSocket peer state of {route} is above Cloudflare's 2048-byte socket attachment; subscribe to fewer topics",
    cause:
      'The topics and the state of a socket of `cloudflare.websocket: "durable"` no longer fit the 2048 bytes Cloudflare keeps with a socket.',
    fix: "Subscribe the peer to fewer topics, or to topics with shorter names.",
  },
  HAMUR_E2157: {
    title: "A queue message arrives for a queue no hook takes",
    message: "queue {queue} has no cloudflare:queue hook",
    cause:
      "The Worker is bound as the consumer of a queue other than `tasks.queue`, and the app registers no `cloudflare:queue` hook.",
    fix: "Register a `cloudflare:queue` hook, or remove the consumer from the wrangler config.",
  },
  HAMUR_E2158: {
    title: "HAMUR_CLUSTER_WORKERS is not a worker count",
    message: 'HAMUR_CLUSTER_WORKERS must be a positive integer or "auto" (got {value})',
    cause:
      '`HAMUR_CLUSTER_WORKERS`, or `node.cluster`, is set to something other than a positive whole number or `"auto"`.',
    fix: 'Set it to a whole number above 0 or to `"auto"`, or unset it.',
  },
  HAMUR_E2159: {
    title: "A file named by server.https cannot be read",
    message: "server.https.{field}: cannot read {value}: {reason}",
    cause: "`server.https.key`, `cert` or `ca` is a path, and the file does not exist or cannot be read.",
    fix: "Give the path of a PEM file the server can read, or the PEM text itself.",
  },
  HAMUR_E2160: {
    title: "server.https has a key without a cert, or the cert without a key",
    message:
      "server.https needs both a key and a cert ({missing} is missing; set HAMUR_SSL_{variable} or server.https.{missing})",
    cause: "Only one of the key and the cert is set, in `server.https` or in `HAMUR_SSL_KEY` and `HAMUR_SSL_CERT`.",
    fix: "Set both, or neither to serve plain HTTP.",
  },
  HAMUR_E2161: {
    title: "A boolean environment variable is not 1, true, 0 or false",
    message: "{name} must be 1, true, 0 or false (got {value})",
    cause: "`HAMUR_HTTP2` or `HAMUR_HTTP3` is set to a value other than `1`, `true`, `0` or `false`.",
    fix: "Set it to one of those values, or unset it to use the config.",
  },
  HAMUR_E2162: {
    title: "A WebSocket close reason is too long",
    message: "WebSocket close reason must be 123 bytes or fewer",
    cause:
      "`close` of a socket was called with a reason of more than 123 bytes of UTF-8, which a close frame cannot hold.",
    fix: "Shorten the reason to 123 bytes or fewer.",
  },
  HAMUR_E2163: {
    title: "A Vercel Queues region is not a region code",
    message: "Vercel Queues region {value} is not a Vercel region code",
    cause: "The `region` given to a queue call, or `VERCEL_REGION`, is not a Vercel region code such as `iad1`.",
    fix: "Use a Vercel region code, or leave the region out.",
  },
  HAMUR_E2164: {
    title: "Vercel Queues has no OIDC token",
    message:
      "Vercel Queues needs the OIDC token Vercel sends with each function invocation as the x-vercel-oidc-token header; call enqueue while a request, a cron or a queue message is handled, not at module load",
    cause:
      "A queue call ran where Vercel's OIDC token is not available: at module load, or outside a function invocation.",
    fix: "Call `enqueue` while a request, a cron or a queue message is handled.",
  },
  HAMUR_E2165: {
    title: "ISR revalidation has no VERCEL_URL",
    message: "ISR revalidation needs VERCEL_URL, which Vercel sets for every deployment",
    cause:
      "A page was revalidated on the vercel preset where `VERCEL_URL` is not set, which is outside a Vercel deployment.",
    fix: "Run the build on Vercel, or set `VERCEL_URL` to the deployment's host.",
  },
  HAMUR_E2166: {
    title: "A host resolves to no address or to a private one",
    message: "resolves to {to}",
    cause:
      "The host of a fetch made with the pinned fetch has no address, or resolves to a private, loopback or link-local address, which the check refuses so a name cannot reach the server's own network.",
    fix: "Use a host that resolves to a public address.",
  },
  HAMUR_E2167: {
    title: "A key of the app's staticwebapp.config.json has the wrong type",
    message: "{file} {key} must be {kind}",
    cause:
      "`routes` of the `staticwebapp.config.json` of the app is not an array, or `globalHeaders`, `platform` or `navigationFallback` is not an object.",
    fix: "Give the key the type the message names.",
  },
  HAMUR_E2168: {
    title: "The app's web.config has more than one system.webServer element",
    message: "{file} has {count} <system.webServer> elements in <configuration>; merge them into one",
    cause:
      "The `web.config` of the app has more than one `system.webServer` element under `configuration`, and Hamur adds its settings to one.",
    fix: "Merge the `system.webServer` elements into one.",
  },
  HAMUR_E2169: {
    title: "A route rule target has ** right after its host",
    message: "{kind} target {to} has ** right after the host, so the request could extend the host; put a / before **",
    cause:
      "The target of a redirect or a proxy route rule has `**` directly after the host, so the request's own path could extend the host and send it elsewhere.",
    fix: "Put a `/` before `**`.",
  },
  HAMUR_E2170: {
    title: "A stage of hamur/pipeline is called outside the server's fetch",
    message: "{name}() of hamur/pipeline runs only in the fetch of defineServer, with the ctx the server passed it",
    cause:
      "A built-in stage such as `staticFiles()` was called, not by `pipeline()` inside the `fetch` of `defineServer`, so it has no `ctx` the server passed.",
    fix: "Call the stage only from the `fetch` of `defineServer`, with the `ctx` the server passed it.",
  },
  HAMUR_E2171: {
    title: "pipeline() is given something that is not a stage",
    message: "pipeline() argument {index} must be a stage, a function of (request, ctx, next) (got {got})",
    cause: "An argument of `pipeline()` is not a function of `(request, ctx, next)`.",
    fix: "Pass the built-in stages and your own stage functions.",
  },
  HAMUR_E2172: {
    title: "A storage driver is missing a required option",
    message: "The {driver} storage driver needs {option}",
    cause:
      "A storage mount config leaves out an option its driver requires, and the environment variable that stands in for it, if the message names one, is not set.",
    fix: "Set the option in the mount's config under `storage`, or set the environment variable the message names.",
  },
  HAMUR_E2173: {
    title: "A storage driver option has the wrong value",
    message: "The {driver} storage driver's {option} must be {kind}",
    cause: "An option of a storage mount config is not of the type or in the range the driver takes.",
    fix: "Give the option a value of the kind the message names.",
  },
  HAMUR_E2174: {
    title: "A storage driver runs only on Cloudflare Workers",
    message: "The {driver} storage driver runs only on Cloudflare Workers ({missing} is not available)",
    cause:
      "A mount uses a Cloudflare storage driver in a process that has no Workers runtime, so the module or global it reads is missing.",
    fix: "Use the driver on the `cloudflare` preset, or mount another driver for this preset.",
  },
  HAMUR_E2175: {
    title: "vercel-runtime-cache runs only on Vercel Functions",
    message: "vercel-runtime-cache runs only on Vercel Functions",
    cause: "A mount uses the `vercel-runtime-cache` driver where Vercel's runtime cache is not available.",
    fix: "Use the driver on the `vercel` preset, or mount another driver elsewhere.",
  },
  HAMUR_E2176: {
    title: "The redis driver has no sockets on Cloudflare",
    message: "The redis storage driver found no cloudflare:sockets",
    cause: "A `redis` mount on the `cloudflare` preset could not import `cloudflare:sockets`.",
    fix: "Turn on the Workers `nodejs_compat` flag of the wrangler config, or mount another driver.",
  },
  HAMUR_E2177: {
    title: "A Cloudflare binding of a storage driver is not in the environment",
    message: 'The {driver} storage driver found no {kind} binding "{binding}" in env{hint}',
    cause:
      "The `binding` option of a Cloudflare storage mount names a binding that the Worker's environment does not hold.",
    fix: "Declare the binding in the wrangler config, or fix the `binding` option.",
  },
  HAMUR_E2178: {
    title: "A storage driver is used after dispose",
    message: "The {driver} storage driver is closed (dispose was called)",
    cause: "The app called a storage method after the driver was disposed.",
    fix: "Do not use the storage after `dispose`, or mount the driver again.",
  },
  HAMUR_E2179: {
    title: "A SQL storage table name is not a plain identifier",
    message: "Invalid {driver} storage table name {table}",
    cause: "The `table` option of a `sqlite` or `planetscale` mount has characters other than letters, digits and `_`.",
    fix: "Use a table name of letters, digits and `_`.",
  },
  HAMUR_E2180: {
    title: "The azure-blob driver has both accountKey and sasToken",
    message: 'The azure-blob storage driver takes "accountKey" or "sasToken", not both',
    cause: "The `azure-blob` mount sets both `accountKey` and `sasToken`.",
    fix: "Keep one of them.",
  },
  HAMUR_E2181: {
    title: "The azure-blob accountKey is not base64",
    message: 'The azure-blob "accountKey" is not base64',
    cause: "The `accountKey` of an `azure-blob` mount, or `AZURE_STORAGE_KEY`, holds characters that base64 does not.",
    fix: "Copy the account key from the Azure portal as it is.",
  },
  HAMUR_E2182: {
    title: "A storage key has a dot segment a URL cannot carry",
    message: '{what} "{key}" has a "." or ".." segment, which a URL cannot carry',
    cause:
      "A key given to the `s3` or `azure-blob` driver holds a `.` or `..` path segment, which a URL would resolve away.",
    fix: "Rename the key so no segment is `.` or `..`.",
  },
  HAMUR_E2183: {
    title: "A GitHub path is not found",
    message: "github {where} not found{hint}",
    cause:
      "The `github` storage driver asked the API for a repository, branch or tree that it answers with 404, which GitHub also does for a private repository without access.",
    fix: "Check `repo`, `branch` and `dir`, and set `token` for a private repository.",
  },
  HAMUR_E2184: {
    title: "A GitHub tree is too large",
    message:
      'github tree of "{repo}" at "{ref}" is truncated by the API (over 100000 entries or 7 MB); set "dir" to a smaller directory{suffix}',
    cause: "The tree of the repository holds more than the API lists in one answer.",
    fix: "Set `dir` to a smaller directory.",
  },
  HAMUR_E2185: {
    title: "The planetscale url is not a URL",
    message: 'The planetscale storage driver\'s "url" is not a URL (https://<username>:<password>@<host>)',
    cause: "The `url` option of a `planetscale` mount cannot be parsed as a URL.",
    fix: "Give `url` as `https://<username>:<password>@<host>`.",
  },
  HAMUR_E2186: {
    title: "The planetscale url has an unsupported scheme",
    message:
      'The planetscale storage driver needs an https:// or mysql:// url (http:// only for localhost; got "{protocol}" for host "{hostname}")',
    cause:
      "The `url` option of a `planetscale` mount is not `https://` or `mysql://`, or is `http://` for a host other than localhost.",
    fix: "Use an `https://` url.",
  },
  HAMUR_E2187: {
    title: "The planetscale url has no credentials",
    message:
      'The planetscale storage driver\'s "url" needs a username and a password (https://<username>:<password>@<host>)',
    cause: "The `url` option of a `planetscale` mount has no username or no password.",
    fix: "Put the username and password in the url.",
  },
  HAMUR_E2188: {
    title: "A planetscale storage value is not a safe integer",
    message: "planetscale storage cannot write {value} as an integer",
    cause: "A number the driver writes to an integer column, such as an expiry, is not a safe integer.",
    fix: "Pass a ttl that gives a finite, safe integer.",
  },
  HAMUR_E2189: {
    title: "A planetscale storage key is too long",
    message: 'planetscale storage key {key} is too long: {size} bytes with a trailing "$", the limit is {limit}',
    cause: "A key is longer than the key column holds.",
    fix: "Shorten the key.",
  },
  HAMUR_E2190: {
    title: "A planetscale storage value is too large",
    message:
      "planetscale storage value of key {key} is too large: {size} bytes, the limit is {limit} (a statement is at most 64 MiB and a value is sent as hex, twice its size)",
    cause: "A value is larger than a single statement can carry.",
    fix: "Store a smaller value, or keep large values in a blob store.",
  },
  HAMUR_E2191: {
    title: "A planetscale row was removed during an increment",
    message: "planetscale storage: the row of {key} was removed while it was incremented",
    cause: "Another writer removed the row between the read and the write of `increment`.",
    fix: "Do not remove a counter while it is incremented, or retry the call.",
  },
  HAMUR_E2192: {
    title: "BLOB_READ_WRITE_TOKEN is not a Vercel Blob token",
    message: "BLOB_READ_WRITE_TOKEN is not a Vercel Blob read-write token (vercel_blob_rw_<store>_<secret>)",
    cause: "The token a `vercel-blob` mount reads does not start with `vercel_blob_rw_` and a store id.",
    fix: "Use the read-write token of the Blob store from the Vercel dashboard.",
  },
  HAMUR_E2193: {
    title: "The vercel-blob driver has no access option",
    message:
      'The vercel-blob storage driver has no "access" option: it stores private blobs only, since a public blob is served from a CDN cache that cannot be bypassed and a read could miss the last write. Use @hamur/blob for public files',
    cause: "A `vercel-blob` mount sets `access`.",
    fix: "Remove `access`, or use `@hamur/blob` for public files.",
  },
  HAMUR_E2194: {
    title: "A file of the fs driver is not in its format",
    message: "Storage file {file} is not in the fs driver format",
    cause: "A file below the `base` of an `fs` mount was not written by the driver, or was changed after.",
    fix: "Point `base` to a directory that only the storage writes.",
  },
  HAMUR_E2195: {
    title: "A stored item is not in the storage format",
    message: "Storage item {where} is not in the storage format",
    cause: "The value a driver returned for a key is not the envelope that Hamur writes.",
    fix: "Clear the key, or point the mount to a store that only the storage writes.",
  },
  HAMUR_E2196: {
    title: "NETLIFY_BLOBS_CONTEXT is not set",
    message: "netlify-blobs needs NETLIFY_BLOBS_CONTEXT (runs on Netlify)",
    cause: "A `netlify-blobs` mount ran where Netlify sets no `NETLIFY_BLOBS_CONTEXT`.",
    fix: "Use the driver on the `netlify` preset, or mount another driver elsewhere.",
  },
  HAMUR_E2197: {
    title: "NETLIFY_BLOBS_CONTEXT cannot be read",
    message: "NETLIFY_BLOBS_CONTEXT is not the base64 JSON of an object with siteID and token",
    cause:
      "The variable is not base64 of a JSON object with a string `siteID` and `token`, or one of its other fields is not a string.",
    fix: "Leave the variable as Netlify sets it.",
  },
  HAMUR_E2198: {
    title: "A netlify-blobs store name has a slash",
    message: 'The netlify-blobs storage driver "name" must not contain forward slashes (got {name})',
    cause: "The `name` option of a `netlify-blobs` mount holds `/` or `%2F`.",
    fix: "Use a name without a slash.",
  },
  HAMUR_E2199: {
    title: "A netlify-blobs store name is too long",
    message: 'The netlify-blobs storage driver "name" is {bytes} bytes; Netlify Blobs allows at most {limit}',
    cause: "The `name` option of a `netlify-blobs` mount is longer than Netlify allows.",
    fix: "Shorten the name.",
  },
  HAMUR_E2200: {
    title: "A netlify-blobs key starts with a slash",
    message: "netlify-blobs keys must not start with a forward slash",
    cause: "A key given to a `netlify-blobs` mount starts with `/` or `%2F`.",
    fix: "Remove the leading slash.",
  },
  HAMUR_E2201: {
    title: "A netlify-blobs key is too long",
    message: "netlify-blobs key is {bytes} bytes; Netlify Blobs allows at most {limit}",
    cause: "A key is longer than Netlify allows.",
    fix: "Shorten the key.",
  },
  HAMUR_E2202: {
    title: "netlify-blobs deployScoped needs a field of the context",
    message: "netlify-blobs deployScoped needs a {field} in NETLIFY_BLOBS_CONTEXT",
    cause: "A `netlify-blobs` mount with `deployScoped` ran where the context has no `deployID` or `primaryRegion`.",
    fix: "Use `deployScoped` only on a Netlify deploy, or leave it out.",
  },
  HAMUR_E2203: {
    title: "The Netlify deploy ID is not valid",
    message: "netlify-blobs: {id} is not a valid Netlify deploy ID",
    cause: "The `deployID` of NETLIFY_BLOBS_CONTEXT is not an id Netlify issues.",
    fix: "Leave the variable as Netlify sets it.",
  },
  HAMUR_E2204: {
    title: "An overlay mount has no layers",
    message: '{whose} needs "layers", a list of at least one mount config',
    cause: "An `overlay` mount config has no `layers`, or an empty list.",
    fix: "Give `layers` at least one mount config.",
  },
  HAMUR_E2205: {
    title: "An overlay layer has no driver",
    message: '{at} needs a "driver"',
    cause: "A layer of an `overlay` mount is not an object with a `driver` name.",
    fix: "Give the layer a `driver`.",
  },
  HAMUR_E2206: {
    title: "An overlay layer names a driver this build lacks",
    message: "{at} uses the driver {driver}, which this build does not include",
    cause: "The `driver` of an `overlay` layer is not a driver the build includes.",
    fix: "Use a driver name from the storage page.",
  },
  HAMUR_E2207: {
    title: "A storage key is not a string",
    message: "A storage key must be a string",
    cause: "A storage method was called with a key that is not a string.",
    fix: "Pass the key as a string.",
  },
  HAMUR_E2208: {
    title: "A storage key has a dot segment",
    message: "Invalid storage key {key}",
    cause: "A storage key has a `.` or `..` segment or a NUL character, which could walk out of a driver's base.",
    fix: "Remove the segment from the key.",
  },
  HAMUR_E2209: {
    title: "A storage key is empty",
    message: "A storage key must not be empty",
    cause: "A storage method was called with a key that is empty after normalization.",
    fix: "Give a key with at least one segment.",
  },
  HAMUR_E2210: {
    title: "A storage key ends in the metadata mark",
    message: 'Storage key {key} ends in "$", which marks metadata',
    cause: "A key ends in `$`, which the storage keeps for the metadata of an item.",
    fix: "Rename the key, or use `getMeta` and `setMeta`.",
  },
  HAMUR_E2211: {
    title: "A storage prefix ends in the metadata mark",
    message: 'Storage prefix {prefix} ends in "$", which marks metadata',
    cause: "A prefix given to `getKeys` or `clear` ends in `$`.",
    fix: "Rename the prefix.",
  },
  HAMUR_E2212: {
    title: "A prefixStorage prefix is empty",
    message: "prefixStorage prefix {prefix} is empty after normalization",
    cause: "`prefixStorage` got a prefix that normalizes to nothing.",
    fix: "Give a prefix with at least one segment.",
  },
  HAMUR_E2213: {
    title: "A prefixStorage prefix ends in the metadata mark",
    message: 'prefixStorage prefix {prefix} ends in "$", which marks metadata',
    cause: "`prefixStorage` got a prefix that ends in `$`.",
    fix: "Rename the prefix.",
  },
  HAMUR_E2214: {
    title: "A storage ttl is not a positive number",
    message: "ttl must be a positive number of seconds",
    cause: "`setItem` or `increment` got a `ttl` that is not a finite number above 0.",
    fix: "Pass `ttl` in seconds, above 0.",
  },
  HAMUR_E2215: {
    title: "watch got no function",
    message: "watch needs a function",
    cause: "`watch` was called with something other than a function.",
    fix: "Pass a callback.",
  },
  HAMUR_E2216: {
    title: "A getKeys maxDepth is not a count",
    message: "getKeys maxDepth must be a non-negative integer (got {got})",
    cause: "`maxDepth` of `getKeys` is not an integer of 0 or more.",
    fix: "Pass a whole number of 0 or more.",
  },
  HAMUR_E2217: {
    title: "setItemRaw got no bytes",
    message: "setItemRaw takes a Uint8Array",
    cause: "`setItemRaw` was called with a value that is not a `Uint8Array`.",
    fix: "Pass a `Uint8Array`.",
  },
  HAMUR_E2218: {
    title: "setMeta got no object",
    message: "setMeta takes an object (got {got})",
    cause: "`setMeta` was called with a value that is not an object.",
    fix: "Pass an object.",
  },
  HAMUR_E2219: {
    title: "setMeta of a key without an item",
    message: "{label}: setMeta of {key} needs an existing item",
    cause: "`setMeta` was called for a key that holds no item.",
    fix: "Write the item with `setItem` first.",
  },
  HAMUR_E2220: {
    title: "increment got no integer",
    message: "increment needs an integer (got {got})",
    cause: "The `by` of `increment` is not an integer.",
    fix: "Pass a whole number.",
  },
  HAMUR_E2221: {
    title: "increment got no safe integer",
    message: "increment needs a safe integer (got {got})",
    cause: "The `by` of `increment` is an integer outside the safe range.",
    fix: "Pass a number between `Number.MIN_SAFE_INTEGER` and `Number.MAX_SAFE_INTEGER`.",
  },
  HAMUR_E2222: {
    title: "A secret reads an env value that is not set",
    message: "{where} reads env {name}, which is not set",
    cause:
      'A secret option, such as one of a storage mount or its `encrypt`, is `env("NAME")` and the entry of `app/env.ts` is not set.',
    fix: "Set the variable the message names.",
  },
  HAMUR_E2223: {
    title: "A secret reads an env value that is not a string",
    message: "{where} reads env {name}, which is {type}, not a string",
    cause: 'The `env("NAME")` of a secret option reads an entry that is not a string.',
    fix: "Make the entry a string.",
  },
  HAMUR_E2224: {
    title: "A secret is neither a string nor env",
    message: '{where} must be a string or env("NAME")',
    cause: 'An option that holds a secret got something other than text or `env("NAME")`.',
    fix: 'Give the option as text or `env("NAME")`.',
  },
  HAMUR_E2225: {
    title: "A storage encrypt is not env",
    message: 'storage {name} encrypt must be env("NAME"); a key in the config file ends up in the repository',
    cause: 'The `encrypt` option of a storage mount is a string, not `env("NAME")`.',
    fix: 'Write the key in an environment variable and give `encrypt: env("NAME")`.',
  },
  HAMUR_E2226: {
    title: "A storage encrypt has too many keys",
    message: "storage {name} encrypt takes at most {max} keys in env {key} (got {count})",
    cause: "The environment entry of `encrypt` lists more keys than the storage reads.",
    fix: "Keep the newest keys and drop the rest.",
  },
  HAMUR_E2227: {
    title: "A storage encrypt key is missing or short",
    message: "storage {name} encrypt needs env {key} (at least {min} characters)",
    cause: "The environment entry of `encrypt` is not set, or a key in it is shorter than the minimum.",
    fix: "Set the entry to a key of at least the length the message names.",
  },
  HAMUR_E2228: {
    title: "A storage encrypt is on an overlay layer",
    message: "storage {name} layer {layer}: encrypt goes on the mount, not on a layer",
    cause: "A layer of an `overlay` mount has `encrypt`.",
    fix: "Move `encrypt` to the mount.",
  },
  HAMUR_E2229: {
    title: "A storage encrypt is on a driver that reads files it did not write",
    message: "storage {name} cannot encrypt the {driver} driver: it reads files it did not write",
    cause:
      "`encrypt` is set on a mount of a driver that reads a directory or a repository that the storage does not write.",
    fix: "Remove `encrypt`, or mount a driver the storage writes.",
  },
  HAMUR_E2230: {
    title: "implementStorageDriver got no function",
    message: "implementStorageDriver needs a function",
    cause: "`implementStorageDriver` was called with something other than a factory function.",
    fix: "Pass the factory.",
  },
  HAMUR_E2231: {
    title: "createStorageHandler names a mount without a driver",
    message: "createStorageHandler: storage {name} has no driver to serve",
    cause: "`createStorageHandler` was given a mount that has no driver of its own, such as the server assets.",
    fix: "Name a mount that has a driver.",
  },
  HAMUR_E2232: {
    title: "createStorageHandler has no authorize",
    message: "createStorageHandler needs authorize",
    cause: "`createStorageHandler` was called without an `authorize` function.",
    fix: "Pass `authorize`; it decides who may read and write.",
  },
  HAMUR_E2233: {
    title: "restoreSnapshot got no object",
    message: "restoreSnapshot takes an object of keys to values",
    cause: "`restoreSnapshot` was called with a value that is not an object.",
    fix: "Pass the object `snapshot` returned.",
  },
  HAMUR_E2234: {
    title: "A signed S3 stream body has no content-length",
    message:
      'signS3Request needs a "content-length" header for a stream body (S3 refuses a chunked upload): {method} {key}',
    cause: "`signS3Request` got a stream body without a `content-length` header.",
    fix: "Set the header, or pass the body as bytes.",
  },
  HAMUR_E2235: {
    title: "A presigned S3 expiry is out of range",
    message: "presign expiresIn must be 1 to {max} seconds (got {got})",
    cause: "`expiresIn` of `presignS3` is not a whole number from 1 to the S3 maximum.",
    fix: "Pass a whole number of seconds in range.",
  },
  HAMUR_E2236: {
    title: "A presigned S3 content length is not a size",
    message: "presignS3 contentLength must be a whole number of bytes (got {got})",
    cause: "`contentLength` of `presignS3` is negative or not a whole number.",
    fix: "Pass the size in bytes.",
  },
  HAMUR_E2237: {
    title: "A presigned S3 query has a reserved name",
    message: 'presignS3 query cannot set "{name}": the X-Amz-* parameters are the signature\'s',
    cause: "`query` of `presignS3` has a name that starts with `X-Amz-`.",
    fix: "Rename the parameter.",
  },
  HAMUR_E2238: {
    title: "The redis url has a bad percent escape",
    message: "The redis storage driver url has a bad percent escape in its user or password",
    cause: "The user or the password of the `url` of a `redis` mount has a `%` that is not an escape.",
    fix: "Escape `%` as `%25` in the url.",
  },
  HAMUR_E2239: {
    title: "The redis url is not a redis url",
    message: "The redis storage driver needs a redis:// or rediss:// url (got {got})",
    cause: "The `url` of a `redis` mount cannot be parsed, or does not start with `redis://` or `rediss://`.",
    fix: "Give `url` as `redis://` or `rediss://`.",
  },
  HAMUR_E2240: {
    title: "The redis url has no host",
    message: "The redis storage driver url has no host",
    cause: "The `url` of a `redis` mount has no host.",
    fix: "Put the host in the url.",
  },
  HAMUR_E2241: {
    title: "The redis url path is not a database number",
    message: 'The redis storage driver url path is a database number (got "/{path}")',
    cause: "The path of the `url` of a `redis` mount is not a whole database number.",
    fix: "Use `/0`, `/1` and so on, or no path.",
  },
  HAMUR_E2242: {
    title: "HAMUR_KEY is not 32 bytes of base64",
    message: "HAMUR_KEY must be 32 bytes of base64",
    cause:
      "An entry of `HAMUR_KEY`, or of `HAMUR_DEV_KEY`, is not base64 or base64url text of 32 bytes. The message never shows the value.",
    fix: "Make a key with `hamur create-key` and set it as `HAMUR_KEY`.",
  },
  HAMUR_E2243: {
    title: "HAMUR_KEY holds more keys than the limit",
    message: "HAMUR_KEY holds at most {max} keys",
    cause: "`HAMUR_KEY` lists more comma-separated keys than the limit.",
    fix: "Keep the current key and the keys still needed to open older values, and remove the rest.",
  },
  HAMUR_E2244: {
    title: "A call needs the app key and HAMUR_KEY is not set",
    message: "HAMUR_KEY is not set; run hamur create-key --env, or set it in the deployment",
    cause: "A call that needs the app key ran where `HAMUR_KEY` is not set: a built server, or a production prerender.",
    fix: "Run `hamur create-key --env`, or set `HAMUR_KEY` in the deployment.",
  },
  HAMUR_E2245: {
    title: "A basic auth realm is not a valid quoted string",
    message: "{name} realm {problem}",
    cause:
      "The `realm` option of `requireBasicAuth` or `basicAuth` is not a string, or holds a character a quoted header value cannot carry.",
    fix: 'Give a `realm` of printable Latin-1 characters without `"` or `\\`.',
  },
  HAMUR_E2246: {
    title: "The verify option of an auth check is not a function",
    message: "{name} verify must be a function",
    cause: "The `verify` option of `requireBasicAuth`, `basicAuth` or `requireBearerToken` is not a function.",
    fix: "Give `verify` a function, or use the credentials option.",
  },
  HAMUR_E2247: {
    title: "An auth check is given credentials and verify",
    message: "{name} takes {{ {given} }} or {{ verify }}, not both",
    cause:
      "The options of `requireBasicAuth`, `basicAuth` or `requireBearerToken` hold both the credentials and `verify`.",
    fix: "Keep one of the two.",
  },
  HAMUR_E2248: {
    title: "An auth check is given neither credentials nor verify",
    message: "{name} needs {{ {given} }} or {{ verify }}; {rule}",
    cause:
      "The options of `requireBasicAuth`, `basicAuth` or `requireBearerToken` hold neither the credentials nor `verify`, or the credentials are empty.",
    fix: "Give the credentials, not empty, or a `verify` function.",
  },
  HAMUR_E2249: {
    title: "A basic auth username contains a colon",
    message: '{name} username must not contain ":"',
    cause:
      "The `username` of `requireBasicAuth` or `basicAuth` holds a `:`, which the header cannot tell from the end of the name.",
    fix: "Use a username without `:`.",
  },
  HAMUR_E2250: {
    title: "A bearer token is empty",
    message: "{name} token must not be empty",
    cause: "A `token` of `requireBearerToken` is an empty string.",
    fix: "Give a token of at least one character.",
  },
  HAMUR_E2251: {
    title: "jwksUri is not an https URL",
    message: "jwksUri must be an https URL",
    cause: "The `jwksUri` of a JWT key set is not a URL, or is not https; `http` is allowed for a local host only.",
    fix: "Give an `https:` URL.",
  },
  HAMUR_E2252: {
    title: "cacheTtl is not a positive number",
    message: "cacheTtl must be a positive number of seconds",
    cause: "The `cacheTtl` of a JWT key set is not a finite number above zero.",
    fix: "Give a number of seconds above zero.",
  },
  HAMUR_E2253: {
    title: "A JWT algorithm is not supported",
    message: "{caller} does not support the algorithm {algorithm}",
    cause: "`signJWT` or `verifyJWT` is given an `alg` that is not one of the supported algorithms, such as `none`.",
    fix: "Use one of the algorithms the JWT page lists.",
  },
  HAMUR_E2254: {
    title: "A JWK lacks a member the algorithm needs",
    message: "JWT key: an {kind} JWK needs {member} in base64url",
    cause: "A JsonWebKey of an `oct` or RSA key has no `k` or `n`, or it is not base64url.",
    fix: "Give the JWK its `k` or `n` as base64url.",
  },
  HAMUR_E2255: {
    title: "A JWT key lacks the usage of the call",
    message: 'JWT key: a {caller} key needs the "{use}" usage',
    cause: "A `CryptoKey` given to `signJWT` or `verifyJWT` was not made for signing or verifying.",
    fix: "Import the key with the `sign` usage for `signJWT` and `verify` for `verifyJWT`.",
  },
  HAMUR_E2256: {
    title: "A JWT key is a PEM string",
    message: "JWT key: a string key is an HMAC secret; give a public or private key as a JsonWebKey or CryptoKey",
    cause:
      "A string key that starts with `-----BEGIN` is given to `signJWT` or `verifyJWT`, which read a string as an HMAC secret.",
    fix: "Import the PEM key as a `CryptoKey`, or give it as a JsonWebKey.",
  },
  HAMUR_E2257: {
    title: "A JWT key is of a type the calls do not take",
    message: "JWT key must be a CryptoKey, a JsonWebKey, or an HMAC secret string or bytes",
    cause: "The key given to `signJWT` or `verifyJWT` is not a `CryptoKey`, a JsonWebKey, a string or bytes.",
    fix: "Give one of the key forms the message lists.",
  },
  HAMUR_E2258: {
    title: "A JWK given to signJWT has no private part",
    message: "signJWT needs a private key: the JWK has no d",
    cause: "The JsonWebKey given to `signJWT` for an RSA or EC key is a public key.",
    fix: "Give the private JWK, with `d`.",
  },
  HAMUR_E2259: {
    title: "A JWK cannot be imported",
    message: "JWT key: the {kty} JWK could not be imported for {alg}: {reason}",
    cause: "The runtime refused to import the JsonWebKey for the algorithm; `reason` is its message.",
    fix: "Give a well-formed JWK of the type the algorithm needs.",
  },
  HAMUR_E2260: {
    title: "A JWT option is not a finite number of seconds",
    message: "{caller} {name} must be a finite number of seconds",
    cause: "`expiresIn` or `notBefore` of `signJWT` is not a finite number.",
    fix: "Give a number of seconds.",
  },
  HAMUR_E2261: {
    title: "signJWT is not given a payload object",
    message: "signJWT needs a payload object",
    cause: "The payload given to `signJWT` is not an object.",
    fix: "Give an object of claims.",
  },
  HAMUR_E2262: {
    title: "A JWT claim is set in the payload and as an option",
    message: "signJWT got {claim} in the payload and {option}",
    cause: "`signJWT` is given a claim in the payload and the option that sets the same claim.",
    fix: "Set the claim in one place.",
  },
  HAMUR_E2263: {
    title: "A JWT key does not fit the algorithm",
    message: "signJWT: the key does not fit {alg}",
    cause: "The key given to `signJWT` is of another type than the algorithm needs.",
    fix: "Give a key of the type of `alg`.",
  },
  HAMUR_E2264: {
    title: "verifyJWT is not given algorithms",
    message: "verifyJWT needs options.algorithms, a list of the algorithms to accept",
    cause: "`verifyJWT` is called without `options.algorithms`, or with an empty list.",
    fix: "Give the algorithms to accept; never take the one the token names.",
  },
  HAMUR_E2265: {
    title: "A verifyJWT time option is not a number of seconds",
    message: "verifyJWT {option} must be a non-negative number of seconds",
    cause: "`clockTolerance` or `maxAge` of `verifyJWT` is not a finite number of zero or more.",
    fix: "Give a number of seconds of zero or more.",
  },
  HAMUR_E2266: {
    title: "A seal purpose is not visible ASCII",
    message: "seal purpose must be 1 to 128 visible ASCII characters",
    cause:
      "The `purpose` of a seal call is empty, longer than 128 characters or holds a character that is not visible ASCII.",
    fix: "Give a purpose of 1 to 128 visible ASCII characters.",
  },
  HAMUR_E2267: {
    title: "A seal purpose is reserved for Hamur",
    message: 'seal purpose "{purpose}" is reserved for Hamur',
    cause: "The `purpose` of `seal` or `unseal` starts with `hamur-`, which Hamur's own sealed values use.",
    fix: "Use a purpose of your own.",
  },
  HAMUR_E2268: {
    title: "sealFor is not given a hamur purpose",
    message: '{name} needs a purpose, a string starting with "hamur-"',
    cause: "`sealFor` or `unsealFor` is called without a `purpose`, or with one that is not a string.",
    fix: "Give a purpose that starts with `hamur-`.",
  },
  HAMUR_E2269: {
    title: "sealFor is given a purpose that is not Hamur's",
    message: '{name} purpose "{purpose}" is not reserved for Hamur; app values use seal',
    cause: "The `purpose` of `sealFor` or `unsealFor` does not start with `hamur-`, or is the default purpose.",
    fix: "Use `seal` and `unseal` for the app's own values.",
  },
  HAMUR_E2270: {
    title: "A ttl is not a positive integer of seconds",
    message: "{name} ttl must be a positive integer of seconds",
    cause:
      "The `ttl` of `seal` or `signURL` is not a positive integer, or reaches past the last date a timestamp holds.",
    fix: "Give a whole number of seconds above zero.",
  },
  HAMUR_E2271: {
    title: "A password is shorter than the limit",
    message: "{name} needs a password of at least {min} characters",
    cause: "The password of `seal` or `useSession` is missing, is not a string, or is shorter than the limit.",
    fix: "Give a password of at least the length the message names, or leave it out to use `HAMUR_KEY`.",
  },
  HAMUR_E2272: {
    title: "A session password is shorter than the limit",
    message: "A session password must be at least {min} characters",
    cause: "The password given to the session `seal` is missing, is not a string, or is shorter than the limit.",
    fix: "Give a password of at least the length the message names.",
  },
  HAMUR_E2273: {
    title: "More passwords than the limit",
    message: "{name} takes at most {max} passwords",
    cause: "The password list of `seal` or `useSession` is longer than the limit.",
    fix: "Keep the current password and the ones still needed to open older values.",
  },
  HAMUR_E2274: {
    title: "A sealed value is too large",
    message: "seal value is too large: sealed it would be over 1 MiB, which unseal refuses",
    cause: "The value given to `seal` would be longer than 1 MiB sealed.",
    fix: "Seal less data, and keep the rest in a store.",
  },
  HAMUR_E2275: {
    title: "More cookie secrets than the limit",
    message: "signed cookie takes at most {max} secrets",
    cause: "The `secret` list of a signed cookie is longer than the limit.",
    fix: "Keep the current secret and the ones still needed to read older cookies.",
  },
  HAMUR_E2276: {
    title: "A cookie secret is shorter than the limit",
    message: "signed cookie needs a secret of at least {min} characters",
    cause: "The `secret` of a signed cookie is missing, is not a string, or is shorter than the limit.",
    fix: "Give a secret of at least the length the message names, or leave it out to use `HAMUR_KEY`.",
  },
  HAMUR_E2277: {
    title: "A session flash key is not a string",
    message: "session.{method} key must be a string",
    cause: "A `session.flash` call is given a key that is not a string.",
    fix: "Give a string key.",
  },
  HAMUR_E2278: {
    title: "A session flash value is undefined",
    message: "session.flash needs a value; undefined cannot be stored",
    cause: "`session.flash` is called with `undefined`, which the payload cannot hold.",
    fix: "Give a value, or leave the call out.",
  },
  HAMUR_E2279: {
    title: "A session maxAge is below one second",
    message: "useSession maxAge must be at least 1 second",
    cause: "The `maxAge` of `useSession` is not a finite number of 1 or more.",
    fix: "Give a number of seconds of 1 or more.",
  },
  HAMUR_E2280: {
    title: "A session idleTimeout is below one second",
    message: "useSession idleTimeout must be at least 1 second",
    cause: "The `idleTimeout` of `useSession` is not an integer of 1 or more.",
    fix: "Give a whole number of seconds of 1 or more.",
  },
  HAMUR_E2281: {
    title: "A session header is not a header name",
    message: "useSession header must be a header name",
    cause: "The `header` option of `useSession` is not a valid header name.",
    fix: "Give a name of letters, digits and `-`.",
  },
  HAMUR_E2282: {
    title: "A session header name is reserved",
    message: 'useSession header "{header}" is reserved; use a name of your own such as "x-hamur-session"',
    cause: "The `header` option of `useSession` names a header the server uses itself.",
    fix: "Use a name of your own, such as `x-hamur-session`.",
  },
  HAMUR_E2283: {
    title: "A stored session has no expiry",
    message: "useSession with storage needs maxAge or idleTimeout; a stored session without one is never removed",
    cause: "`useSession` is given `storage` and neither `maxAge` nor `idleTimeout`.",
    fix: "Give one of them.",
  },
  HAMUR_E2284: {
    title: "A session storage is not mounted",
    message: "useSession storage {storage} is not mounted{hint}",
    cause: "The `storage` option of `useSession` names a storage that no mount provides.",
    fix: "Mount the storage as the message says, or name one that is mounted.",
  },
  HAMUR_E2285: {
    title: "useSession is called twice with other options",
    message: 'useSession was already called for the cookie "{cookie}" in this request with other options',
    cause: "`useSession` ran twice in one request for one cookie with different options.",
    fix: "Call it with the same options, or give each session its own `name`.",
  },
  HAMUR_E2286: {
    title: "session.update is not given an object",
    message: "session.update takes an object",
    cause: "`session.update` is called with something that is not an object, or with an array.",
    fix: "Give an object of the keys to change.",
  },
  HAMUR_E2287: {
    title: "session.regenerate is not given an object",
    message: "session.regenerate data must be an object",
    cause: "The `data` option of `session.regenerate` is not an object, or is an array.",
    fix: "Give an object.",
  },
  HAMUR_E2288: {
    title: "A chunked cookie is signed",
    message: 'setChunkedCookie cannot sign cookie "{name}": signed cookies cannot be chunked',
    cause: "`setChunkedCookie` is given the `signed` option.",
    fix: "Leave `signed` out; seal the value first with `seal`.",
  },
  HAMUR_E2289: {
    title: "An access token needs the request context",
    message:
      "an access token needs the request context: server.asyncContext: true in hamur.config.ts, and on cloudflare the nodejs_compat compatibility flag",
    cause: "A call that runs as one caller ran where Hamur keeps no request context.",
    fix: "Set `server.asyncContext: true` in `hamur.config.ts`, and on cloudflare the `nodejs_compat` compatibility flag.",
  },
  HAMUR_E2290: {
    title: "Password hashing needs a server",
    message: "hashPassword and verifyPassword need a server; the static preset has none",
    cause: "`hashPassword` or `verifyPassword` ran in a build whose preset has no server.",
    fix: "Use a preset with a server.",
  },
  HAMUR_E2291: {
    title: "An argon2id hash is used off the bun preset",
    message: "argon2id hashes verify only on the bun preset",
    cause: "`server.passwordHash` is `argon2id`, or a stored hash is argon2id, and the preset is not bun.",
    fix: "Use the bun preset, or `pbkdf2-sha256`.",
  },
  HAMUR_E2292: {
    title: "signURL is not given an app path",
    message: 'signURL takes an app path that starts with "/" (got "{path}")',
    cause: "The path given to `signURL` does not start with `/`, or is a URL of another origin.",
    fix: "Give a path of the app that starts with `/`.",
  },
  HAMUR_E2293: {
    title: "taint is given a short string",
    message: "taint needs a string of at least 8 characters",
    cause: "`taint` is given a string of fewer than 8 characters, which would match too much.",
    fix: "Taint a longer string, or an object.",
  },
  HAMUR_E2294: {
    title: "A handler's authorize key is not valid",
    cause:
      "The `authorize` key of `defineHandler` is not an object literal, has a key other than `action`, `resource`, `context` and `denyStatus`, or gives one of them a value of the wrong kind.",
    fix: "Write `authorize` as an object literal with a string literal `action`, a `resource` function, optionally a `context` function and a `denyStatus` of 403 or 404.",
  },
  HAMUR_E2295: {
    title: "defineEntities is given a key or a function it does not take",
    cause:
      "`defineEntities` of `server/policies/entities.ts` has a key other than `principal`, `sources` and `links`, or `principal`, `links` or an entity source is not a function.",
    fix: "Give `defineEntities` only `principal`, `sources` and `links`, each a function (`sources` an object of functions).",
  },
  HAMUR_E2296: {
    title: "Authorization is used in an app without policies",
    message:
      "authorization needs policies and server/policies/entities.ts with defineEntities({{ principal, sources }})",
    cause:
      "`authorize`, `can`, `canEach`, `redact`, `explain`, `getPrincipal` or `authorizedWhere` ran in an app that has no policies and no `server/policies/entities.ts`.",
    fix: "Add a `server/policies/` folder with the policy files and an `entities.ts` that exports `defineEntities({ principal, sources })`.",
  },
  HAMUR_E2297: {
    title: "The principal of defineEntities is not { type, id } or null",
    message: "principal of defineEntities must return {{ type, id }}, both strings, or null",
    cause:
      "The `principal` function of `defineEntities` returned something other than `null` or an object with a string `type` and a string `id`.",
    fix: "Return `null` when no one is signed in, else `{ type, id }` with both strings.",
  },
  HAMUR_E2298: {
    title: "An authorization check runs inside the code it waits for",
    cause:
      "The `principal` function, an entity source or `links` of `defineEntities` ran an authorization check, or asked for the principal, while the check waits for it, which would never finish.",
    fix: "Read the data in the resolver without a check: query the table directly instead of calling `authorize`, `can` or `getPrincipal`.",
  },
  HAMUR_E2299: {
    title: "A check names an action the schema does not declare",
    message: "{action} is not an action of the authorization schema",
    cause:
      "`authorize`, `can`, `canEach`, `explain` or `authorizedWhere` was given an action that the authorization schema does not declare.",
    fix: "Use an action of the schema, or declare it there.",
  },
  HAMUR_E2300: {
    title: "A check's resource or context does not fit the schema",
    cause:
      "The resource a check was given is not `{ type, id }`, is of a type the action does not apply to, or the context does not match the type the schema declares for the action.",
    fix: "Pass a resource of a type the action applies to, as `{ type, id }` with both strings, and a context of the declared type.",
  },
  HAMUR_E2301: {
    title: "An entity type of the schema has no source",
    message:
      "server/policies/entities.ts has no source for {type}, an entity type of the schema with attributes or parents",
    cause:
      "A policy read an entity whose type has attributes, tags or parents in the schema, and `sources` of `defineEntities` has no function for that type.",
    fix: "Add a source for the type to `sources` of `defineEntities`.",
  },
  HAMUR_E2302: {
    title: "An authorization check loaded too many entities",
    message: "authorization loaded more than {max} entities in one request",
    cause: "The entity sources were asked for more entities than one request may load.",
    fix: "Narrow what the policies read, or list a resource with `authorizedWhere` instead of checking each one.",
  },
  HAMUR_E2303: {
    title: "An entity source returned something that is not a list of entities",
    cause:
      "An entity source returned a value that is not a list, a list of promises, an entity whose `id` is not a string, or the same entity twice.",
    fix: "Return a list of `{ id, attrs }` objects with unique string ids, awaited with `Promise.all` where each is read separately.",
  },
  HAMUR_E2304: {
    title: "An entity source returned an entity the schema does not accept",
    cause:
      "An entity returned by a source has a key other than `id`, `attrs`, `parents` and `tags`, is not a plain object, has an attribute, tag or parent the schema does not declare, or a value of another type than the schema declares.",
    fix: "Return entities as plain `{ id, attrs, parents?, tags? }` objects whose attributes, tags and parents match the schema.",
  },
  HAMUR_E2305: {
    title: "An entity's parent chain is too deep",
    message: "entity {entity} has a parent chain deeper than {max}",
    cause: "The parents an entity source returned lead through more levels than a check follows.",
    fix: "Flatten the parent chain, or return the ancestors in `parents` directly.",
  },
  HAMUR_E2306: {
    title: "links of defineEntities did not return a list of template links",
    cause: "`links` of `defineEntities` returned something that is not a list, or a list of promises.",
    fix: "Return an awaited list of `{ template, principal?, resource? }` objects.",
  },
  HAMUR_E2307: {
    title: "A template link does not fit its template",
    cause:
      "A link returned by `links` of `defineEntities` is not a plain object, names a template the policies do not have, has a key other than `template`, `principal` and `resource`, gives a slot its template lacks or leaves one out, or names an entity the schema does not declare.",
    fix: "Give each link the template's id and exactly the slots the template has, each an entity of the schema.",
  },
  HAMUR_E2308: {
    title: "A name given to a table source is not an identifier",
    message: "{what} {name} is not an identifier",
    cause:
      "The table, column or alias given to `tableEntities` or `authorizedWhere` is not a plain SQL identifier, optionally with one dot.",
    fix: "Use a name of letters, digits and underscores that does not start with a digit.",
  },
  HAMUR_E2309: {
    title: "A table source does not read an attribute as the schema declares it",
    message: "the tableEntities source for {resource} does not read attribute {name} as the schema declares it, {type}",
    cause:
      "The `tableEntities` source of an entity type maps an attribute to a column of another kind than the schema declares for it, for example without a join for a set.",
    fix: "Map the attribute with the entity and join the schema declares.",
  },
  HAMUR_E2310: {
    title: "authorizedWhere has no table source for a resource type",
    message: "{call} needs a tableEntities source for {type}; a function source cannot become SQL",
    cause:
      "`authorizedWhere` was called for a resource type whose source in `defineEntities` is a function, which cannot become SQL.",
    fix: "Give the type a `tableEntities` source, or check each resource with `can` instead.",
  },
  HAMUR_E2311: {
    title: "CORS credentials are allowed for every origin",
    message: 'handleCors: credentials cannot be used with origin "*"; list the allowed origins',
    cause: '`handleCors`, or a route rule\'s `cors`, has `credentials: true` with no `origin` or with `origin: "*"`.',
    fix: "List the allowed origins, or drop `credentials`.",
  },
  HAMUR_E2312: {
    title: "A CORS origin option is not valid",
    cause:
      'An entry of `origin` is not an `http(s)` origin such as `https://example.com`, `"null"`, or a RegExp that starts with `^`, ends with `$` and has no `g`, `y` or `v` flag.',
    fix: "Write each origin as `https://host[:port]`, or anchor the RegExp and drop its flags.",
  },
  HAMUR_E2313: {
    title: "A CORS method or header is not a token",
    message: "handleCors: invalid {what} {value}",
    cause:
      "An entry of `methods`, `headers` or `exposeHeaders` of `handleCors` is not a string of HTTP token characters.",
    fix: "List header and method names only, without spaces, commas or line breaks.",
  },
  HAMUR_E2314: {
    title: "CORS maxAge is not a whole number of seconds",
    message: "handleCors: maxAge must be a non-negative integer of seconds",
    cause: "`maxAge` of `handleCors` is negative, fractional or not a number.",
    fix: "Give `maxAge` a whole number of seconds from 0.",
  },
  HAMUR_E2315: {
    title: "A CORS preflight status is not 200 or 204",
    message: "handleCors: preflight.status must be 200 or 204",
    cause: "`preflight.status` of `handleCors` is another status.",
    fix: "Use 200 or 204, or leave it out.",
  },
  HAMUR_E2316: {
    title: "The csrf secret is too short",
    message: "csrf needs a secret of at least 32 characters",
    cause: "The `secret` given to `csrf` is not a string of at least 32 characters.",
    fix: "Give a secret of at least 32 random characters, or leave it out to use a key derived from `HAMUR_KEY`.",
  },
  HAMUR_E2317: {
    title: "The csrf session is not a useSession result",
    message: "csrf session must be the awaited result of useSession(event, …)",
    cause: "The `session` given to `csrf` is not what `await useSession(event, …)` returned.",
    fix: "Await `useSession` and pass its result.",
  },
  HAMUR_E2318: {
    title: "An IP range does not parse",
    message: "{place}: {range} is not an IP range",
    cause: "`isIPInRange` or `ipRestriction` was given an address or a CIDR range that is not valid IPv4 or IPv6.",
    fix: "Write the range as an address or as `address/prefix`.",
  },
  HAMUR_E2319: {
    title: "ipRestriction has neither allow nor deny",
    message: "ipRestriction needs {{ allow }} or {{ deny }}",
    cause: "`ipRestriction`, or a route rule's `ipRestriction`, has no `allow` and no `deny`.",
    fix: "Give a list of ranges in `allow`, `deny` or both.",
  },
  HAMUR_E2320: {
    title: "An ipRestriction list is not an array",
    message: "ipRestriction {key} must be an array of IP ranges",
    cause: "`allow` or `deny` of `ipRestriction` is not an array.",
    fix: "Give a list of IP ranges.",
  },
  HAMUR_E2321: {
    title: "The ipRestriction allow list is empty",
    message: "ipRestriction allow is empty; omit it to allow every address",
    cause: "`allow` of `ipRestriction` is an empty array, which would refuse every address.",
    fix: "Leave `allow` out to let every address the deny list passes through, or list the ranges.",
  },
  HAMUR_E2322: {
    title: "rateLimit has no limit and window",
    message: "rateLimit needs {{ limit, window }}",
    cause: "`rateLimit` was called without an options object.",
    fix: "Give `{ limit, window }`.",
  },
  HAMUR_E2323: {
    title: "A rateLimit limit or window is out of range",
    message: "rateLimit {field} {problem}",
    cause:
      "`limit` of `rateLimit` is not a whole number from 1 to 1000000, or `window` not a whole number of seconds from 1 to 86400.",
    fix: "Give a whole number inside the range.",
  },
  HAMUR_E2324: {
    title: "The rateLimit key is not ip, fingerprint or a function",
    message: 'rateLimit key must be "ip", "fingerprint" or a function',
    cause: "`key` of `rateLimit` is another value.",
    fix: 'Use `"ip"`, `"fingerprint"` or a function that returns the key.',
  },
  HAMUR_E2325: {
    title: "The rateLimit storage is not a mount name",
    message: "rateLimit storage must be the name of a storage mount",
    cause: "`storage` of `rateLimit` is not a non-empty string.",
    fix: "Give the name of a storage mount, or leave it out for `ratelimit`.",
  },
  HAMUR_E2326: {
    title: "A rateLimit key function returned something that is not a string",
    message: "rateLimit key must return a string (got {got})",
    cause: "The `key` function of `rateLimit` returned `null` or a value that is not a string.",
    fix: "Return a string, such as the user's id.",
  },
  HAMUR_E2327: {
    title: "verifyTurnstile has no secret",
    message: "verifyTurnstile needs runtimeConfig.{key}",
    cause: "`verifyTurnstile` was called without `secret`, and `runtimeConfig.turnstileSecretKey` is not set.",
    fix: "Set `runtimeConfig.turnstileSecretKey`, or pass `secret`.",
  },
  HAMUR_E2328: {
    title: "The Turnstile secret in runtimeConfig is not a string",
    message: "verifyTurnstile reads runtimeConfig.{key}, which is a {type}, not a string",
    cause: "`runtimeConfig.turnstileSecretKey` is set to a value that is not a string.",
    fix: "Set it to the widget's secret key as a string.",
  },
  HAMUR_E2329: {
    title: "The Turnstile secret is empty",
    message: "verifyTurnstile secret must not be empty",
    cause: "The `secret` given to `verifyTurnstile` is an empty string.",
    fix: "Pass the widget's secret key, or leave `secret` out to read `runtimeConfig.turnstileSecretKey`.",
  },
  HAMUR_E2330: {
    title: "An mcp tool, resource or prompt is not a handler",
    message: "{label} must be a handler made with defineHandler",
    cause:
      "An entry of `mcp.tools`, `mcp.resources` (its `handler`) or `mcp.prompts` is not a value `defineHandler` returns.",
    fix: "Make each tool, resource handler and prompt with `defineHandler`.",
  },
  HAMUR_E2331: {
    title: "An mcp tool, resource or prompt has a key of an endpoint",
    message: "{label} cannot have route, raw, websocket, batch, live, jsonRpc or mcp",
    cause:
      "The handler of an `mcp` tool, resource or prompt sets `route`, `raw`, `websocket`, `batch`, `live`, `jsonRpc` or `mcp`, which would make it an endpoint of its own.",
    fix: "Remove the option; the `mcp` endpoint answers for the handler.",
  },
  HAMUR_E2332: {
    title: "An mcp option has the wrong type",
    message: "{option} must be {kind}",
    cause:
      "`mcp`, `mcp.instructions`, `mcp.tools`, `mcp.resources` or `mcp.prompts` is not the type the message names.",
    fix: "Give the option the type the message names.",
  },
  HAMUR_E2333: {
    title: "mcp.resourceMetadata is wrong",
    cause:
      "`mcp.resourceMetadata` is not an object of `authorizationServers` (at least one https: URL) and `scopesSupported` (strings), or the route of the endpoint has a parameter or a wildcard. The message names which.",
    fix: "Fix the metadata as the message says, and give the endpoint a fixed route.",
  },
  HAMUR_E2334: {
    title: "An mcp resource has both or neither of uri and uriTemplate",
    message: "{label} needs uri or uriTemplate, not both",
    cause: "An entry of `mcp.resources` sets both `uri` and `uriTemplate`, or neither.",
    fix: "Set exactly one of them.",
  },
  HAMUR_E2335: {
    title: "A field of an mcp resource is not a string",
    message: "{label}: {key} must be a string",
    cause: "The `uri`, `uriTemplate` or `mimeType` of an entry of `mcp.resources` is not a string.",
    fix: "Write the field as a string.",
  },
  HAMUR_E2336: {
    title: "The uriTemplate of an mcp resource is not supported",
    cause:
      "The `uriTemplate` of an entry of `mcp.resources` has an operator, a modifier, a list of variables or an unbalanced brace, or two variables in one path segment. Only `{name}` expressions of RFC 6570 level 1 are read.",
    fix: "Write the template with `{name}` expressions only, each in its own path segment.",
  },
  HAMUR_E2337: {
    title: "Two mcp resources have the same uri",
    message: "{label}: {key} {written} is already resource {owner}",
    cause: "Two entries of `mcp.resources` have the same `uri` or the same `uriTemplate`.",
    fix: "Give each resource its own `uri` or `uriTemplate`.",
  },
  HAMUR_E2338: {
    title: "The input schema of an mcp tool or prompt cannot be turned into JSON Schema",
    message:
      "{label}: its input schema has no ~standard.jsonSchema; use a library that implements Standard JSON Schema",
    cause:
      "The `input` of a tool or prompt of `mcp` is a Standard Schema without `~standard.jsonSchema`, so Hamur cannot tell the client its arguments.",
    fix: "Use a schema library that implements Standard JSON Schema.",
  },
  HAMUR_E2339: {
    title: "The input of an mcp tool or prompt is not an object schema",
    message: "{label}: input must be an object schema (MCP {kind} arguments are an object)",
    cause:
      "The `input` schema of a tool or prompt of `mcp` does not describe an object, and MCP arguments are an object.",
    fix: "Make `input` an object schema.",
  },
  HAMUR_E2340: {
    title: "An argument of an mcp prompt is not a string schema",
    message: "{label}: argument {argument} must be a string schema (MCP prompt arguments are strings)",
    cause:
      "A property of the `input` schema of a prompt of `mcp` is not a string, and MCP prompt arguments are strings.",
    fix: "Make each property of the prompt's `input` a string schema.",
  },
  HAMUR_E2341: {
    title: "An mcp tool has no description",
    message: "{label} needs meta.description",
    cause:
      "The handler of a tool of `mcp` has no `meta.description`, or it is empty. A client shows it to the model that picks the tool.",
    fix: "Set `meta.description` on the handler.",
  },
  HAMUR_E2342: {
    title: "A schema of an mcp tool converts to something other than an object",
    message: "{label}: its {direction} schema's ~standard.jsonSchema.{direction} returned no object",
    cause:
      "`~standard.jsonSchema.input` or `~standard.jsonSchema.output` of a schema of a tool or prompt of `mcp` returned a value that is not an object.",
    fix: "Fix the schema library's conversion, or use another schema.",
  },
  HAMUR_E2343: {
    title: "The annotations of an mcp tool are not an object",
    message: "{label}: annotations must be an object; it takes {keys}",
    cause: "`annotations` of an entry of `mcp.tools` is not an object.",
    fix: "Write `annotations` as an object of the keys the message lists.",
  },
  HAMUR_E2344: {
    title: "The annotations of an mcp tool have an unknown key",
    message: "{label}: annotations has no key {key}; it takes {keys}",
    cause: "`annotations` of an entry of `mcp.tools` has a key that MCP does not define.",
    fix: "Use only the keys the message lists.",
  },
  HAMUR_E2345: {
    title: "An x-mcp-header of an mcp tool is not valid",
    message: "{label}: x-mcp-header {value} at {pointer} is invalid: {reason}",
    cause:
      "A property of the input schema of a tool of `mcp` has an `x-mcp-header` that breaks the rules of MCP: its name, where it sits, its type or a repeat. The message names which.",
    fix: "Fix the `x-mcp-header` as the reason says.",
  },
  HAMUR_E2346: {
    title: "An mcp resource handler returned a stream",
    message: "mcp resource {name} returned a stream; a resource read answers one result",
    cause: "The handler of an entry of `mcp.resources` returned a stream, and a resource read answers one result.",
    fix: "Return the resource's contents as a value.",
  },
  HAMUR_E2347: {
    title: "A feed date is not a date",
    message: "feed: {label} {value} is not a date",
    cause:
      "A date of the feed or of an item, such as `published` or `updated`, is not a `Date` or a string `new Date` can read.",
    fix: "Give a valid `Date` or date string.",
  },
  HAMUR_E2348: {
    title: "A feed URL is relative and site.url is not set",
    message: 'feed: {what} "{value}" is relative and site.url is not set',
    cause: "A link, image or enclosure of the feed is a relative URL, and `site.url` is not set to resolve it against.",
    fix: "Set `site.url`, or write the URL in full.",
  },
  HAMUR_E2349: {
    title: "A feed URL is not a URL",
    message: 'feed: {what} "{value}" is not a URL',
    cause: "A link, image or enclosure of the feed is not a URL.",
    fix: "Write a valid URL.",
  },
  HAMUR_E2350: {
    title: "An Atom item has no date",
    message: 'feed: atom item "{title}" needs published or updated',
    cause: "An item of an Atom feed has neither `published` nor `updated`.",
    fix: "Set `published` or `updated` on the item.",
  },
  HAMUR_E2351: {
    title: "An Atom feed lacks a field",
    message: "feed: atom feed needs {what}",
    cause: "An Atom feed has no items and no `updated`, or has no `link` and no `site.url` to name its id.",
    fix: "Set `updated`, `link` or `site.url` as the message says.",
  },
  HAMUR_E2352: {
    title: "A feed format is not known",
    message: 'feed: format "{format}" must be "rss", "atom" or "json"',
    cause: "The `format` the feed callback returned is not `rss`, `atom` or `json`.",
    fix: "Use one of the three formats, or leave `format` out for `rss`.",
  },
  HAMUR_E2353: {
    title: "An event stream field has a line break",
    message: "The event stream {name} must be a string without CR, LF or NUL",
    cause:
      "The `id` or `event` of an event pushed to an event stream is not a string, or holds a CR, LF or NUL, which would end the field.",
    fix: "Pass a string without those characters.",
  },
  HAMUR_E2354: {
    title: "An event stream retry is not a number of milliseconds",
    message: "The event stream retry must be a non-negative integer of milliseconds; got {value}",
    cause: "The `retry` of an event pushed to an event stream is not a non-negative integer.",
    fix: "Pass a non-negative integer of milliseconds.",
  },
  HAMUR_E2355: {
    title: "An event stream heartbeat is not a delay",
    message: "heartbeat must be false, 0 or an integer from 1 to {max} milliseconds; got {value}",
    cause: "The `heartbeat` option of an event stream is not `false`, `0` or an integer from 1 to 2147483647.",
    fix: "Set `heartbeat` to one of those.",
  },
  HAMUR_E2356: {
    title: "An event stream source yields something without data",
    message: "createEventStream source must yield objects with data",
    cause: "The iterable given to `createEventStream` yielded a value that is not an object with a `data` key.",
    fix: "Yield `{ data, id?, event?, retry? }`.",
  },
  HAMUR_E2357: {
    title: "A stream type is not a string",
    message: "createStream type must be a content type string",
    cause: "The `type` option of `createStream` is not a string.",
    fix: "Pass a content type string such as `text/plain`.",
  },
  HAMUR_E2358: {
    title: "A stream was written something other than text or bytes",
    message: "createStream write takes a string or a Uint8Array",
    cause: "`write` of a `createStream` writer was called with a value that is not a string or a `Uint8Array`.",
    fix: "Write a string or a `Uint8Array`.",
  },
  HAMUR_E2359: {
    title: "A server.openapi path is not a path",
    message: 'server.openapi.{key} must start with "/", hold no "?" or "#"; got {path}',
    cause: "`server.openapi.path` or `server.openapi.ui.path` does not start with `/` or holds `?` or `#`.",
    fix: "Write the path as `/name`.",
  },
  HAMUR_E2360: {
    title: "server.openapi.ui is not a UI option",
    message: 'server.openapi.ui must be false, "scalar", "swagger" or {{ provider, path }} (got {ui})',
    cause: '`server.openapi.ui` is not `false`, `"scalar"`, `"swagger"` or an object with a `provider` of those.',
    fix: "Use one of the listed forms.",
  },
  HAMUR_E2361: {
    title: "The OpenAPI UI and the document share a path",
    message: "server.openapi.ui.path must differ from server.openapi.path",
    cause: "`server.openapi.ui.path` equals `server.openapi.path`, so one route would answer both.",
    fix: "Give the UI its own path.",
  },
  HAMUR_E2362: {
    title: "server.openapi is not a config",
    message: "server.openapi must be true, false or an object",
    cause: "`server.openapi` is not `true`, `false` or an object.",
    fix: "Set it to `true`, `false` or an object of options.",
  },
  HAMUR_E2363: {
    title: "A server.openapi key is written by Hamur",
    message: "server.openapi.{key} cannot be set; Hamur writes it",
    cause: "`server.openapi` sets a key that Hamur fills in itself from the routes.",
    fix: "Remove the key.",
  },
  HAMUR_E2364: {
    title: "server.openapi.prerender is not a boolean",
    message: "server.openapi.prerender must be a boolean (got {value})",
    cause: "`server.openapi.prerender` is set to something other than `true` or `false`.",
    fix: "Set it to `true` or `false`.",
  },
  HAMUR_E2365: {
    title: "A WebSocket topic is not a name",
    message: "WebSocket topic must be a non-empty string of at most {max} characters",
    cause:
      "A topic given to `publish`, `subscribe` or `unsubscribe` is not a string, is empty or is longer than 256 characters.",
    fix: "Use a non-empty string of at most 256 characters.",
  },
  HAMUR_E2366: {
    title: "A WebSocket topic uses Hamur's prefix",
    message: 'topics starting "{prefix}" are Hamur\'s own',
    cause: "App code published to a topic that starts with `hamur:`, which Hamur keeps for its own messages.",
    fix: "Choose a topic name without that prefix.",
  },
  HAMUR_E2367: {
    title: "The WebSocket origin option is not a rule",
    message: 'WebSocket option origin must be "same", "any", a list of origins or a function (got {value})',
    cause: '`origin` of a `websocket` is not `"same"`, `"any"`, an array or a function.',
    fix: "Use one of the listed forms.",
  },
  HAMUR_E2368: {
    title: "A WebSocket origin entry is not an origin",
    message:
      'WebSocket origin entry {value} must be an origin such as "https://app.example" (scheme, host and port only)',
    cause:
      "An entry of the `origin` list of a `websocket` is not an origin: it has a path, a query, a trailing slash or no scheme.",
    fix: "Write each entry as scheme, host and port only.",
  },
  HAMUR_E2369: {
    title: "The websocket option is not an object of hooks",
    message: "websocket must be an object of hooks",
    cause: "The `websocket` of a handler is not an object.",
    fix: "Pass an object of hooks such as `{ open, message }`.",
  },
  HAMUR_E2370: {
    title: "A websocket option has an unknown key",
    message: '{subject} "{key}" is not a key; use {keys}',
    cause: "`websocket` or `websocket.schema` has a key the message does not list.",
    fix: "Use only the keys the message lists.",
  },
  HAMUR_E2371: {
    title: "The WebSocket ping is not below the idle timeout",
    message: "websocket ping ({ping}) must be below idleTimeout ({idleTimeout}), or 0",
    cause:
      "`ping` of a `websocket` is the same as or above `idleTimeout`, so a quiet peer would time out before it is pinged.",
    fix: "Set `ping` below `idleTimeout`, or to 0.",
  },
  HAMUR_E2372: {
    title: "The WebSocket maxBackpressure is not a size",
    message: "websocket maxBackpressure must be a positive integer of bytes (got {value})",
    cause: "`maxBackpressure` of a `websocket` is not a positive integer.",
    fix: "Set it to a positive integer of bytes.",
  },
  HAMUR_E2373: {
    title: "The WebSocket compress option is not a boolean",
    message: "websocket compress must be true or false (got {value})",
    cause: "`compress` of a `websocket` is not `true` or `false`.",
    fix: "Set it to `true` or `false`.",
  },
  HAMUR_E2374: {
    title: "The WebSocket durableName is not a function",
    message: "websocket durableName must be a function (got {value})",
    cause: "`durableName` of a `websocket` is set to something other than a function.",
    fix: "Pass a function of the event that returns the name.",
  },
  HAMUR_E2375: {
    title: "The WebSocket schema option is not an object",
    message: "websocket schema must be an object; use {keys}",
    cause: "`websocket.schema` is not an object.",
    fix: "Pass an object with `message`, `send` or both.",
  },
  HAMUR_E2376: {
    title: "A WebSocket peer sent a value it cannot send",
    message: "peer.send takes a string, ArrayBuffer or Uint8Array; set websocket.schema to send JSON values",
    cause:
      "`peer.send` was called with a value that is not a string, an `ArrayBuffer` or a `Uint8Array`, on a route without `websocket.schema`.",
    fix: "Send a string or bytes, or set `websocket.schema` to send JSON values.",
  },
  HAMUR_E2377: {
    title: "A WebSocket time is not a number of seconds",
    message: "websocket {name} must be an integer from 0 to {max} seconds (got {value})",
    cause: "`idleTimeout` or `ping` of a `websocket` is not an integer from 0 to the maximum.",
    fix: "Set it to an integer number of seconds in range.",
  },
  HAMUR_E2378: {
    title: "A WebSocket hook is not a function",
    message: 'WebSocket hook "{name}" must be a function',
    cause:
      "`upgrade`, `open`, `message`, `close`, `error` or `drain` of a `websocket` is set to something other than a function.",
    fix: "Pass a function.",
  },
  HAMUR_E2379: {
    title: "A GraphQL resolver returned a value its enum does not have",
    message: 'Enum "{name}" cannot represent value: {value}',
    cause: "A resolver returned a value for a field of an enum type, and the value is not one of the enum's values.",
    fix: "Return one of the values the enum lists in the schema.",
  },
  HAMUR_E2380: {
    title: "A GraphQL abstract type resolved to a type that is not a member",
    message: 'Runtime Object type "{name}" is not a possible type for "{abstract}" (field {coordinate}).',
    cause:
      "`__resolveType` of an interface or union, or the `__typename` of a value, named an object type that does not implement the interface or belong to the union.",
    fix: "Return the name of an object type of the interface or union.",
  },
  HAMUR_E2381: {
    title: "A GraphQL abstract type cannot be resolved",
    message:
      'Abstract type "{name}" must resolve to an Object type at runtime for field {coordinate}; provide a __resolveType resolver or a string __typename on the value.',
    cause:
      "A field of an interface or union type returned a value with no `__resolveType` resolver for the type and no string `__typename`.",
    fix: "Provide `__resolveType` for the type, or return values with a string `__typename`.",
  },
  HAMUR_E2382: {
    title: "The GraphQL resolvers are not valid",
    message: "Invalid GraphQL resolvers:\n{problems}",
    cause:
      "A file under `server/graphql/` does not match the schema: a type or field it defines is not in the schema, a root field has no resolver, a scalar is not made with `defineScalar`, or `context.ts` has no function as its default export. The message lists each problem.",
    fix: "Fix each problem the message lists.",
  },
  HAMUR_E2383: {
    title: "A GraphQL subscription field has no subscribe resolver",
    message: "The subscription field {coordinate} has no subscribe resolver.",
    cause: "A subscription was run for a field that has no `subscribe` resolver.",
    fix: "Add a `subscribe` resolver for the field.",
  },
  HAMUR_E2384: {
    title: "A GraphQL list field returned something that is not a list",
    message: "Expected Iterable, but did not find one for field {coordinate}.",
    cause: "A resolver returned a string, or a value with no iterator, for a field whose type is a list.",
    fix: "Return an array or another iterable for the field.",
  },
  HAMUR_E2385: {
    title: "A cache profile is not defined",
    message: "unknown cache profile {name} (known: {known})",
    cause: "A cache option or `cacheLife` names a profile that is neither built in nor in `server.cache.profiles`.",
    fix: "Use one of the profiles the message lists, or define it in `server.cache.profiles`.",
  },
  HAMUR_E2386: {
    title: "A cache option is not a number of seconds",
    message: "Cache option {name} must be a {kind} number of seconds",
    cause:
      "`maxAge`, `staleMaxAge`, `clientMaxAge` or another lifetime of a cache is not a finite number of seconds in the range the message names.",
    fix: "Give the option a number of seconds in that range.",
  },
  HAMUR_E2387: {
    title: "maxEntrySize of a cache is not a positive integer",
    message: "{owner} maxEntrySize must be a positive integer of bytes (got {got})",
    cause: "`maxEntrySize` of a cache is not a positive safe integer of bytes.",
    fix: "Set `maxEntrySize` to a positive integer of bytes, or remove it.",
  },
  HAMUR_E2388: {
    title: "maxResolveTime of a cache is not a number of seconds",
    message: "maxResolveTime must be a number of seconds, 0 or Infinity (got {got})",
    cause: "`maxResolveTime` of a cache is not a number, or is negative.",
    fix: "Set `maxResolveTime` to a number of seconds, `0` or `Infinity`.",
  },
  HAMUR_E2389: {
    title: "cacheLife is given something that is not a profile",
    message: "cacheLife profile must be a profile name or {{ maxAge }} (got {got})",
    cause: "The argument of `cacheLife` is neither the name of a profile nor an object with `maxAge`.",
    fix: "Pass a profile name, or an object such as `{ maxAge: 60 }`.",
  },
  HAMUR_E2390: {
    title: "revalidateTag is given a mode it does not have",
    message: 'revalidateTag mode must be "expire" or "stale" (got {got})',
    cause: 'The `mode` option of `revalidateTag` is neither `"expire"` nor `"stale"`.',
    fix: 'Use `"expire"` or `"stale"`, or leave `mode` out for `"expire"`.',
  },
  HAMUR_E2391: {
    title: "revalidatePath is given a path or a type it cannot use",
    message: "revalidatePath {problem}",
    cause:
      'The path of `revalidatePath` is not an app path starting with `/` that has no query or hash, or its `type` is neither `"page"` nor `"layout"`.',
    fix: 'Pass an app path such as `/blog/hello`, and `"page"` or `"layout"` as the type.',
  },
  HAMUR_E2392: {
    title: "revalidatePath names a pattern no page has",
    message: 'revalidatePath({path}, "page"): no page has that pattern',
    cause: '`revalidatePath(path, "page")` was given a route pattern that none of the app\'s pages has.',
    fix: "Pass the pattern exactly as a page's route is written, such as `/blog/[slug]`.",
  },
  HAMUR_E2393: {
    title: "revalidatePath is given a pattern where it takes a path",
    message: "revalidatePath({args}) {problem}",
    cause:
      'A path with a `[param]` segment was passed without the `"page"` type, or with the `"layout"` type, which takes a path prefix.',
    fix: 'Pass the pattern with `"page"`, or a path prefix such as `/blog` with `"layout"`.',
  },
  HAMUR_E2394: {
    title: "A function argument is not a function",
    message: "{call} {verb} a function",
    cause:
      "The argument of `after`, `onDispose`, `definePlugin`, `defineCachedFunction` or `defineCachedHandler` is not a function.",
    fix: "Pass a function.",
  },
  HAMUR_E2395: {
    title: "integrity of a cache is not a non-empty string",
    message: "{owner} integrity must be a non-empty string (got {got})",
    cause: "`integrity` of a cached function or handler is not a non-empty string.",
    fix: "Set `integrity` to a non-empty string, or remove it.",
  },
  HAMUR_E2396: {
    title: "A cache with integrity has an anonymous function",
    message:
      "{owner} integrity needs a named function: with integrity the name, not the source, tells caches apart, so it must be unique per integrity (got an anonymous function)",
    cause:
      "`integrity` is set on a cached function or handler that has no name, so nothing tells its entries apart from another anonymous function's.",
    fix: "Give the function a name that is unique among the functions with the same `integrity`.",
  },
  HAMUR_E2397: {
    title: "A cache has no maxAge",
    message: "{owner} needs maxAge, a profile or server.cache.defaults.maxAge",
    cause:
      "A cached function, handler or `$fetch` call has no `maxAge`, no profile and no `server.cache.defaults.maxAge` to take one from.",
    fix: "Set `maxAge` or a profile in the options, or `server.cache.defaults.maxAge` in `hamur.config.ts`.",
  },
  HAMUR_E2398: {
    title: "The tags option of a cache is not a list of tags",
    message: "Cache option tags must {rule}",
    cause: "`tags` of a cache is not an array of tags or a function, or the function did not return an array.",
    fix: "Give `tags` an array of tags, or a function that returns one.",
  },
  HAMUR_E2399: {
    title: "A cache hook returns something that is not a boolean",
    message: "{owner} {hook} must return a boolean (got {got})",
    cause:
      "`shouldBypassCache`, `shouldInvalidateCache`, `validate` or `shouldCache` of a cache returned a value that is not `true` or `false`.",
    fix: "Return a boolean from the hook.",
  },
  HAMUR_E2400: {
    title: "A cache hook is not a function",
    message: "{owner} {hook} must be a function (got {got})",
    cause:
      "`getMaxAge`, `shouldBypassCache`, `shouldInvalidateCache` or `validate` of a cache is set to something other than a function.",
    fix: "Set the hook to a function, or remove it.",
  },
  HAMUR_E2401: {
    title: "A cache option is not a boolean",
    message: "defineCachedHandler {option} must be a boolean (got {got})",
    cause:
      "`sendCacheControl` or `streamFill` of `defineCachedHandler` is set to something other than `true` or `false`.",
    fix: "Set the option to `true` or `false`.",
  },
  HAMUR_E2402: {
    title: "The base of a cache is not a mount name",
    message: "{owner} base must be a mount name or a non-empty array of distinct mount names (got {got})",
    cause: "`base` of a cache is not a storage mount name or a non-empty array of distinct mount names.",
    fix: "Set `base` to the name of a mount, or an array of distinct names.",
  },
  HAMUR_E2403: {
    title: "An allow list of a cache has the wrong type",
    message: "{who} {option} must be {rule} (got {got})",
    cause:
      "`allowQuery` of a cache is neither `true` nor an array of query names, or `allowCookies` is not an array of cookie names.",
    fix: "Set the option as the message says.",
  },
  HAMUR_E2404: {
    title: "allowCookies and varies cookie are set together",
    message:
      'allowCookies and varies: ["cookie"] cannot be set together; allowCookies already keys on the named cookies',
    cause: "A cache sets `allowCookies` and also lists `cookie` in `varies`, which would key on every cookie.",
    fix: "Keep `allowCookies`, which keys on the named cookies, and remove `cookie` from `varies`.",
  },
  HAMUR_E2405: {
    title: "A list of a $fetch serverCache option is not an array of strings",
    message: "{owner} {field} must be an array of strings (got {got})",
    cause: "`varies` or `tags` of the `serverCache` option of a `$fetch` call is not an array of strings.",
    fix: "Give the option an array of strings.",
  },
  HAMUR_E2406: {
    title: "The serverCache option of $fetch is not an object",
    message: "{owner} must be false or an object of cache options (got {got})",
    cause: "The `serverCache` option of a `$fetch` call is neither `false` nor an object of cache options.",
    fix: "Pass `false`, or an object such as `{ maxAge: 60 }`.",
  },
  HAMUR_E2407: {
    title: "A cache tag has characters it cannot have",
    message: "cache tag {tag} must be 1 to 256 printable ASCII characters without spaces or commas",
    cause:
      "A tag given to a cache, a route rule or `revalidateTag` is not 1 to 256 printable ASCII characters without spaces or commas.",
    fix: "Use a tag of printable ASCII characters, with no spaces or commas.",
  },
  HAMUR_E2408: {
    title: "A define call has a key it does not take",
    message: "{call} has no {key}; it takes {keys}",
    cause: "`defineTask` or `defineListener` was given an object with a key it does not take.",
    fix: "Remove the key, or fix its spelling.",
  },
  HAMUR_E2409: {
    title: "A schema is not a Standard Schema",
    message: "{subject} must be a Standard Schema{or}",
    cause:
      "The `input` of a task, a schema of `defineAppEvents` or the `validate` of a body read is not a Standard Schema.",
    fix: "Pass a schema from a library that implements Standard Schema.",
  },
  HAMUR_E2410: {
    title: "An enqueued payload is too large for Cloudflare Queues",
    message: "enqueue payload is {kb} KB; Cloudflare Queues take 128 KB",
    cause: "The payload of `enqueue`, with the task name, is over the 128 KB a Cloudflare Queues message holds.",
    fix: "Send less data: store it and enqueue its key.",
  },
  HAMUR_E2411: {
    title: "The queue binding of enqueue is not in the worker's env",
    message: "enqueue needs the queue binding {binding} (tasks.queue.binding), which is not in the worker's env",
    cause: "`tasks.queue.binding` names a binding that the deployed worker does not have.",
    fix: "Declare the queue in the `queues.producers` of the wrangler config under that binding name.",
  },
  HAMUR_E2412: {
    title: "The delay of enqueue is not a whole number of seconds",
    message: "enqueue delay must be a whole number of seconds from 0 to {max} (got {got})",
    cause: "`delay` of `enqueue` is not an integer from 0 to the longest delay Cloudflare Queues allow.",
    fix: "Pass a whole number of seconds within the range.",
  },
  HAMUR_E2413: {
    title: "enqueue is given a delay the preset cannot keep",
    message: "enqueue delay {problem}",
    cause:
      "`enqueue` has a `delay` during the prerender, or on a function preset with no queue configured, where nothing waits for the run.",
    fix: "Remove the delay, or set `tasks.queue` where the message says.",
  },
  HAMUR_E2414: {
    title: "enqueue is called while the server shuts down",
    message:
      "enqueue({name}) was refused: the server is shutting down (enqueue is not durable on the {runtime} preset)",
    cause:
      "`enqueue` was called after the server began to drain, on a preset that keeps no queue, so the run would be lost.",
    fix: "Call `enqueue` before the server stops, or use a preset with a queue.",
  },
  HAMUR_E2415: {
    title: "A key of defineListener is not valid",
    message: "{key} must be {rule}",
    cause: "`on` of `defineListener` is not an app event name, or `run` is not a function.",
    fix: "Set `on` to the name of an app event and `run` to a function.",
  },
  HAMUR_E2416: {
    title: "An app event is emitted that is not declared",
    message: "{label}: not an app event; declare it in server/events.ts or in a module's addAppEvents file",
    cause:
      "`emitAppEvent` was given a name that neither `server/events.ts` nor a module's `addAppEvents` file declares.",
    fix: "Declare the event with `defineAppEvents` in `server/events.ts`, or in the file the module passes to `addAppEvents`, or fix the name.",
  },
  HAMUR_E2417: {
    title: "The payload of an app event is refused by its schema",
    message: "{label}: the payload is refused by its schema: {reason}{where}",
    cause: "The payload given to `emitAppEvent` does not match the schema the event was declared with.",
    fix: "Emit a payload that matches the schema, or change the schema.",
  },
  HAMUR_E2418: {
    title: "The buckets of a metric are not in increasing order",
    message: 'metric "{name}": buckets must be finite numbers in increasing order',
    cause: "`buckets` of a histogram is empty, holds a number that is not finite, or is not in increasing order.",
    fix: "List finite bucket bounds in increasing order.",
  },
  HAMUR_E2419: {
    title: "A metric name is not valid",
    message: "metric name must match {pattern} (got {got})",
    cause: "The name given to a counter, gauge or histogram is not a string of the form the message names.",
    fix: "Start the name with a letter and use letters, digits, `_`, `.`, `/` or `-`, at most 255 characters.",
  },
  HAMUR_E2420: {
    title: "A metric name is used for two kinds of metric",
    message: 'metric "{name}" is a {existing}, not a {type}',
    cause: "A metric name already made as one kind of instrument was asked for as another.",
    fix: "Use another name for the second metric.",
  },
  HAMUR_E2421: {
    title: "An OTLP export is dropped",
    message: "OTLP export dropped {count} {noun}: {reason}",
    cause:
      "The OTLP endpoint refused or did not answer an export, and the retries ran out, so the spans, logs or metrics of that batch are lost.",
    fix: "Check the endpoint, the headers and the network of the OTLP exporter in the config.",
  },
  HAMUR_E2422: {
    title: "A Server-Timing name is not valid",
    message: "setServerTiming: name must match {pattern} (got {got})",
    cause: "The name given to `setServerTiming` is not a token of the form the message names.",
    fix: "Use a name of the form the message shows.",
  },
  HAMUR_E2423: {
    title: "A Server-Timing duration is not a number",
    message: "setServerTiming: duration must be a finite number of ms (got {got})",
    cause: "The duration given to `setServerTiming` is not a finite number.",
    fix: "Pass a finite number of milliseconds.",
  },
  HAMUR_E2424: {
    title: "readAsset is given something that is not an asset URL",
    message: "readAsset(url): {problem}",
    cause:
      "The argument of `readAsset` is not a string, is a `data:` URL without a comma, or is not an absolute path of the app's assets.",
    fix: "Pass the URL an asset import gave.",
  },
  HAMUR_E2425: {
    title: "readAsset needs a variable the platform did not set",
    message: "readAsset needs {name}, which {platform} sets for every deployment",
    cause: "`readAsset` ran on Vercel or Netlify where the variable that holds the deployment's address is missing.",
    fix: "Run on the platform's deployment, or set the variable.",
  },
  HAMUR_E2426: {
    title: "The limit given to assertBodySize is not valid",
    message: "assertBodySize limit must be a positive integer of bytes (got {got})",
    cause: "The `limit` of `assertBodySize` is not a positive integer.",
    fix: "Pass a positive integer of bytes.",
  },
  HAMUR_E2427: {
    title: "useEvent() is called outside a request",
    message: "{call} was called outside a request",
    cause:
      "`useEvent()` ran where no request runs: module scope, a server plugin, a timer started outside a request, or a WebSocket hook after the upgrade.",
    fix: "Call it inside a request, or pass the event where the function takes one.",
  },
  HAMUR_E2428: {
    title: "A server call needs the request context, which is off",
    message: "{call} needs the request context; set server.asyncContext: true in hamur.config.ts",
    cause: "`server.asyncContext` is `false`, so `useEvent()` and the calls that find the request through it cannot.",
    fix: "Set `server.asyncContext` to `true`, or pass the event.",
  },
  HAMUR_E2429: {
    title: "The runtime has no AsyncLocalStorage",
    message:
      "{call} needs AsyncLocalStorage, which this runtime does not provide; on cloudflare add the nodejs_compat compatibility flag",
    cause: "The runtime the server runs on does not provide `AsyncLocalStorage`, which the request context needs.",
    fix: "On Cloudflare add the `nodejs_compat` compatibility flag; elsewhere pass the event.",
  },
  HAMUR_E2430: {
    title: "A service binding of createFetch is used off Cloudflare",
    message: "createFetch binding needs the cloudflare preset",
    cause: "`createFetch` was given a `binding`, which only the cloudflare preset has.",
    fix: "Remove `binding` on the other presets, or build for cloudflare.",
  },
  HAMUR_E2431: {
    title: "A service binding of createFetch is not in the env",
    message: 'createFetch binding "{name}" is not in the env; declare it in services of the wrangler config',
    cause: "`createFetch` names a service binding that the worker's env does not have.",
    fix: "Declare the service in the wrangler config under that name.",
  },
  HAMUR_E2432: {
    title: "A call needs a running app handler",
    message: "{call} needs a running app handler{hint}",
    cause: "`getRouteRules({ path })` or a file-access call ran where no app handler runs, such as a test.",
    fix: "Run it inside the app, or in a test call the matching function the message names.",
  },
  HAMUR_E2433: {
    title: "A handler is not a function or an object with a handler",
    message: "a handler needs a function or an object with a `handler` function",
    cause:
      "`defineHandler` or `defineEventHandler` was given something that is not a function or an object with a `handler` function.",
    fix: "Pass a function of the event, or an object with a `handler` function.",
  },
  HAMUR_E2434: {
    title: "A file's default export is not a handler",
    message: "The default export of {file} is not a handler; give it a function of the event",
    cause: "A file that must export a handler has a default export that is not one.",
    fix: "Export a function of the event, or a handler made with `defineHandler`, as the default.",
  },
  HAMUR_E2435: {
    title: "The key of withLock is empty",
    message: "withLock key must be a non-empty string",
    cause: "The `key` given to `withLock` is not a non-empty string.",
    fix: "Pass a non-empty string.",
  },
  HAMUR_E2436: {
    title: "The ttl of withLock is not a positive integer",
    message: "withLock ttl must be a positive integer of seconds",
    cause: "The `ttl` option of `withLock` is not a positive integer.",
    fix: "Pass a positive integer of seconds.",
  },
  HAMUR_E2437: {
    title: "The storage of withLock cannot hold a lock",
    message: "withLock needs an atomic increment; {storage} {state}; mount it on redis, db or sqlite",
    cause:
      "`withLock` needs an atomic `increment`, and its storage mount is not mounted, has `encrypt`, or uses a driver that is not atomic across instances.",
    fix: "Mount the storage on `redis`, `db` or `sqlite`, as the message says.",
  },
  HAMUR_E2438: {
    title: "onFile returns something that is not a file",
    message: "onFile must return a File, a string or nothing",
    cause: "The `onFile` callback of a multipart read returned a value that is not a `File`, a string or `undefined`.",
    fix: "Return a `File` or a string, or nothing to skip the file.",
  },
  HAMUR_E2439: {
    title: "fromNodeHandler is given something that is not a function",
    message: "fromNodeHandler needs a function (req, res, next) (got {got})",
    cause: "The argument of `fromNodeHandler` is not a function.",
    fix: "Pass a Node middleware of `(req, res, next)`.",
  },
  HAMUR_E2440: {
    title: "fromNodeHandler runs where there is no node:http",
    message: "fromNodeHandler runs on the bun and node presets only: this server entry has no node:http",
    cause: "`fromNodeHandler` ran in a server entry that was built for a preset without `node:http`.",
    fix: "Use it on the bun or node preset, or `fromWebHandler` elsewhere.",
  },
  HAMUR_E2441: {
    title: "server.pubsub has no URL",
    message: "server.pubsub needs url or REDIS_URL",
    cause: "`server.pubsub` is on and neither `url` nor the `REDIS_URL` environment variable is set.",
    fix: "Set `server.pubsub.url` or `REDIS_URL`.",
  },
  HAMUR_E2442: {
    title: "The pubsub URL is not a redis URL",
    message: "{source} must be a redis:// or rediss:// URL",
    cause: "`server.pubsub.url` or `REDIS_URL` does not start with `redis://` or `rediss://`.",
    fix: "Use a `redis://` or `rediss://` URL.",
  },
  HAMUR_E2443: {
    title: "server.revalidate has no token",
    message: "server.revalidate needs {env} or server.revalidate.token",
    cause: "`server.revalidate` is on and neither the environment variable nor `token` gives it a token.",
    fix: "Set the environment variable or `server.revalidate.token`.",
  },
  HAMUR_E2444: {
    title: "The token of server.revalidate is too short",
    message: "server.revalidate token must be at least {min} characters (got {got})",
    cause: "The token of `server.revalidate` is shorter than the minimum.",
    fix: "Use a longer token.",
  },
  HAMUR_E2445: {
    title: "rewriteHTML runs where there is no HTMLRewriter",
    message: "rewriteHTML needs HTMLRewriter, which this runtime does not have (bun or cloudflare preset)",
    cause: "`rewriteHTML` ran on a runtime that has no `HTMLRewriter`.",
    fix: "Use it on the bun or cloudflare preset.",
  },
  HAMUR_E2446: {
    title: "A route has a parameter its input does not declare",
    message: "{fn}: route {path} has parameter {param}, which input does not declare",
    cause: "The path of a route has a `:param` segment that the `input` of its handler has no key for.",
    fix: "Add the parameter to `input`, or take it out of the path.",
  },
  HAMUR_E2447: {
    title: "A SqlFragment is made outside Hamur",
    message: "a SqlFragment is made by Hamur only",
    cause: "Code constructed a `SqlFragment` or called it with a value Hamur did not make.",
    fix: "Build SQL with the `sql` tag, which makes the fragment.",
  },
  HAMUR_E2448: {
    title: "A redirect status is not a redirect",
    message: "Invalid redirect status {status}",
    cause: "The `status` given to `sendRedirect` is not an integer from 300 to 399.",
    fix: "Use a 3xx status such as 301, 302, 307 or 308.",
  },
  HAMUR_E2449: {
    title: "trustedHops is not an integer from 1 to 10",
    message: "trustedHops must be an integer from 1 to 10",
    cause: "`trustedHops` of `getRequestIP` is not an integer from 1 to 10.",
    fix: "Pass the number of proxies in front of the server, from 1 to 10.",
  },
  HAMUR_E2450: {
    title: "The etag of handleCacheHeaders is not quoted",
    message: 'handleCacheHeaders etag must be quoted, such as "v1" or W/"v1" (got {got})',
    cause: "The `etag` given to `handleCacheHeaders` is not a quoted entity tag.",
    fix: 'Quote the value: `"v1"` or `W/"v1"`.',
  },
  HAMUR_E2451: {
    title: "The modifiedTime of handleCacheHeaders is not a date",
    message: "handleCacheHeaders modifiedTime must be a Date, a timestamp or a date string (got {got})",
    cause: "The `modifiedTime` given to `handleCacheHeaders` does not make a valid date.",
    fix: "Pass a `Date`, a timestamp or a date string.",
  },
  HAMUR_E2452: {
    title: "fromWebHandler has no base for a route without a catch-all",
    message:
      'fromWebHandler without base needs a catch-all route such as "/api/hono/**:path"; {pathname} matched a route without one, so pass {{ base }}',
    cause:
      "`fromWebHandler` was given no `base`, and the route that matched has no catch-all segment to take the app's path from.",
    fix: "Use a catch-all route such as `/api/hono/**:path`, or pass `{ base }`.",
  },
  HAMUR_E2453: {
    title: "fromWebHandler is not given a fetch function",
    message: "fromWebHandler needs a fetch function (request, env, ctx) => Response or an app with one (got {got})",
    cause: "The argument of `fromWebHandler` is neither a `fetch` function nor an object with one.",
    fix: "Pass `app.fetch` or the app itself.",
  },
  HAMUR_E2454: {
    title: "The base of fromWebHandler is not a path",
    message: 'fromWebHandler base must be a path that starts with "/" (got {got})',
    cause: "`base` of `fromWebHandler` is not a string starting with `/`.",
    fix: "Pass a path such as `/api/hono`.",
  },
  HAMUR_E2455: {
    title: "A call needs an event in a task",
    message: "{call} was called in task {task}, which runs outside a request",
    cause: "`useEvent()` ran in the `run` of a task, which has no request and so no event.",
    fix: "Pass what the task needs as its payload, or move the shared code into a function both import.",
  },
  HAMUR_E2456: {
    title: "noStore or bypassCache is called with no event",
    message: "{call} needs an event outside a request",
    cause: "`noStore()` or `bypassCache()` was called without an event where no request runs.",
    fix: "Call it inside a request, or pass the event.",
  },
  HAMUR_E2457: {
    title: "useRuntimeConfig is read before the first request without an event",
    message:
      "useRuntimeConfig() needs the event before the first request on the {preset} preset; pass the event, or read it in a server plugin",
    cause:
      "`useRuntimeConfig()` was called with no event on a preset that learns the config from its first request, before any request arrived.",
    fix: "Pass the event, or read the config in a server plugin.",
  },
  HAMUR_E2458: {
    title: "A cache tag uses a prefix Hamur keeps",
    message: "cache tag {tag} uses the reserved prefix {prefix}; {reaches} reaches it",
    cause:
      "A tag of a cache starts with `path:`, `route:` or `layout:`, which Hamur sets on an entry, or with `hamur:tenant:`, which it sets on a tenant's answers for the CDN.",
    fix: "Use another tag, and call the revalidation the message names to reach this one.",
  },
  HAMUR_E2459: {
    title: "An entity is given twice to the authorizer",
    message: "entity {uid} is given twice",
    cause: "The entities given to the authorizer list one entity uid more than once.",
    fix: "Give each entity once.",
  },
  HAMUR_E2460: {
    title: "A policy template has no value for a slot",
    message: "the template has no value for {name}",
    cause:
      "A policy template that still has a `?principal` or `?resource` slot was evaluated or compiled to a condition, and no value was linked to the slot.",
    fix: "Link every slot of the template to an entity before it is used.",
  },
  HAMUR_E2461: {
    title: "A value of a policy is not a Cedar value",
    message: "{value} is not a Cedar value",
    cause:
      "The context or an entity attribute given to the authorizer holds a value Cedar has no type for, such as a function, a symbol, a number that is not a bigint or `undefined`.",
    fix: "Give the authorizer booleans, bigints, strings, entity references, sets, records, decimals, IP addresses, dates or durations.",
  },
  HAMUR_E2462: {
    title: "The logger is given a level it does not know",
    message: "Unknown log level {level}",
    cause:
      "`createLogger` or `setLevel` was given a level that is not `trace`, `debug`, `info`, `warn`, `error`, `fatal` or `silent`.",
    fix: "Use one of the levels the logger lists.",
  },
  HAMUR_E2463: {
    title: "A cookie with a __Host- or __Secure- prefix breaks the prefix rules",
    message: 'cookie "{name}" needs {needs}',
    cause:
      "A cookie whose name starts with `__Host-` or `__Secure-` is written without the attributes its prefix requires, so a browser would drop it.",
    fix: "Write a `__Host-` cookie with `secure`, path `/` and no `domain`, and a `__Secure-` cookie with `secure`.",
  },
  HAMUR_E2464: {
    title: "A cookie name is not valid",
    message: 'Invalid cookie name "{name}"',
    cause: "The name given to `setCookie` or `useCookie` has a character a cookie name cannot hold.",
    fix: "Use a name of letters, digits and the symbols RFC 6265 allows in a token.",
  },
  HAMUR_E2465: {
    title: "A cookie option is not valid",
    message: "Invalid cookie {option} {value}",
    cause:
      "`maxAge` is not a finite number, `domain` or `path` has a character a cookie attribute cannot hold, or `sameSite` is not `lax`, `strict` or `none`.",
    fix: "Give the option a value the message names as valid.",
  },
  HAMUR_E2466: {
    title: "The expires date of a cookie is not valid",
    message: "Invalid cookie expires date",
    cause: "The `expires` option is a `Date` that holds no time.",
    fix: "Pass a valid `Date`, or use `maxAge`.",
  },
  HAMUR_E2467: {
    title: "A function inlined into a page script has no source",
    message: "{subject} has no source to inline (a bound or native function); pass a function written in place",
    cause: "A function given to run before hydration is bound or native, so it has no source text to put in the page.",
    fix: "Pass a function written in place.",
  },
  HAMUR_E2468: {
    title: "A function inlined into a page script reads its closure",
    message: "{subject} reads {name} from its closure; it runs as a standalone script before hydration",
    cause:
      "A function given to run before hydration reads a variable of the scope it was written in, and the page script has nothing but the page's globals.",
    fix: "Read only the function's own parameters and the page's globals.",
  },
  HAMUR_E2469: {
    title: "app/reroute.ts returns a URL outside the app",
    message: "app/reroute.ts {kind} returned {href}, which {problem}",
    cause:
      "The `input` or `output` function of `app/reroute.ts` returned a URL of another origin, or one outside `app.baseURL`.",
    fix: "Return a path of the app, or a URL on its origin below `app.baseURL`.",
  },
  HAMUR_E2470: {
    title: "A routeRules key starts with a method written wrongly",
    message: "routeRules key {key}: the method is upper case, one of {methods}, then one space",
    cause: "A key of `routeRules` starts with a method that is not one upper-case HTTP method followed by one space.",
    fix: "Write the key as `GET /path`, with one of the methods the message lists.",
  },
  HAMUR_E2471: {
    title: "A route rule pattern is not valid",
    message: 'Route rule pattern "{pattern}"{problem}',
    cause:
      "A pattern of `routeRules`, or one a module or the build was given, has a segment the router cannot read; the message says which.",
    fix: "Change the pattern as the message says.",
  },
  HAMUR_E2472: {
    title: "HAMUR_SITE_URL is not an origin",
    message: 'HAMUR_SITE_URL {value} must be an origin such as "https://example.com"',
    cause: "The `HAMUR_SITE_URL` environment variable holds something that is not an `http:` or `https:` origin.",
    fix: "Set it to an origin such as `https://example.com`.",
  },
  HAMUR_E2473: {
    title: "A response status code is not valid",
    message: "Invalid status code {code}",
    cause: "`setResponseStatus` or a response was given a status that is not an integer from 200 to 599.",
    fix: "Use a status from 200 to 599.",
  },
  HAMUR_E2474: {
    title: "A response status text holds a control character",
    message: "Status text must not contain CR, LF or NUL",
    cause: "The status text given to `setResponseStatus` has a carriage return, a line feed or a NUL.",
    fix: "Remove the control characters.",
  },
  HAMUR_E2475: {
    title: "A redirect target has a scheme that is not http or https",
    message: 'Redirect target {to} uses the scheme "{scheme}"; only http: and https: are allowed',
    cause:
      "A redirect, from `redirect()` or a `redirect` route rule, names a target with a scheme other than `http:` or `https:`.",
    fix: "Redirect to a path or an `http:` or `https:` URL.",
  },
  HAMUR_E2476: {
    title: "A rewrite target is not a path of the app",
    message: "rewrite target must be an app path; use a proxy rule for {to}",
    cause: "A `rewrite` route rule names a target that is a URL or starts with `//`, not a path of the app.",
    fix: "Rewrite to a path of the app, or use a `proxy` rule for another host.",
  },
  HAMUR_E2477: {
    title: "defineStorageDriver is given no driver",
    message: "defineStorageDriver needs driver, a path or a package specifier",
    cause: "`defineStorageDriver` was called without `driver`, or with an empty or non-string one.",
    fix: "Give `driver` a package specifier or a path to the driver's file.",
  },
  HAMUR_E2478: {
    title: "defineStorageDriver is given no presets",
    message: "defineStorageDriver({driver}) needs presets, the presets the driver runs on",
    cause:
      "`defineStorageDriver` was called without `presets`, with an empty list, or with an entry that is not a string.",
    fix: "List the presets the driver runs on.",
  },
  HAMUR_E2479: {
    title: "A payload type name is not valid",
    message: "payload type name {name} must match /^[A-Za-z_$][\\w$]*$/",
    cause:
      "A name given to `definePayloadReducer` or `definePayloadReviver`, or a key of `app/transport.ts`, is not an identifier.",
    fix: "Use a name of letters, digits, `_` and `$` that does not start with a digit.",
  },
  HAMUR_E2480: {
    title: "A transport entry has no encode and decode",
    message: 'transport "{name}" in {file} needs encode and decode functions',
    cause: "An entry of `app/transport.ts` lacks `encode` or `decode`, or one of them is not a function.",
    fix: "Give the entry both functions.",
  },
  HAMUR_E2481: {
    title: "A value cannot be serialized",
    message: "Cannot serialize {what} at {where}",
    cause:
      "A value in a payload, an action argument or a server function result is a function, a symbol, a Promise or a class instance that no payload type reduces.",
    fix: "Return plain data, or add a payload type for the value in `app/transport.ts`.",
  },
  HAMUR_E2482: {
    title: "A route rule target reads an env value that is not a URL",
    message:
      "Route rule {key} {kind} reads env {name}, whose value {reason}; it must be an absolute http or https URL without a query or a fragment",
    cause:
      'A `redirect` or `proxy` target starts with `env("NAME")`, and the value of that entry is unset, not a string, not an absolute `http:` or `https:` URL, or has a query or a fragment. The message never shows the value.',
    fix: "Set the variable to a URL such as `https://docs.example.com`, or give the entry a `default` in `app/env.ts`.",
  },
  HAMUR_E2483: {
    title: "A draft mode cookie lifetime is not usable",
    message: "useDraftMode maxAge must be a positive whole number of seconds (got {got})",
    cause: "The `maxAge` passed to `enable()` of `useDraftMode` is not a whole number of seconds from 1 to 999999999.",
    fix: "Pass a positive whole number of seconds, or leave `maxAge` out for one day.",
  },
  HAMUR_E2484: {
    title: "Draft mode has no app key",
    message: "useDraftMode needs HAMUR_KEY; run hamur create-key",
    cause: "`enable()` of `useDraftMode` signs the draft cookie, and the app has no `HAMUR_KEY`.",
    fix: "Run `hamur create-key` and set `HAMUR_KEY` in the environment of the server.",
  },
  HAMUR_E2485: {
    title: "Draft mode is used outside a request",
    message: "useDraftMode needs the event of a request the app handler serves",
    cause:
      "`enable()` of `useDraftMode` got an event that no app request handler is serving, such as one made by hand.",
    fix: "Call `useDraftMode` with the event a route, middleware or handler receives.",
  },
  HAMUR_E2486: {
    title: "bypassCache runs after the cache was looked up",
    message:
      "bypassCache() ran on {path} after its cache was looked up; call it in the tenant source's gate, a request hook or a request step",
    cause:
      "`bypassCache()` ran on a cache fork, inside a fill (a cached function, a cached page's render, a cached handler) or once the answer was made (`beforeResponse`, `afterResponse`), when the cache had already answered or was being filled. The fill it ran in is not stored.",
    fix: "Call it before the caches: in the tenant source's `gate`, a `request` hook or a request step (`middleware`).",
  },
  HAMUR_W2487: {
    title: "Bun's ahead-of-time compiler warns about the server",
    message:
      "Bun's ahead-of-time compiler warns about code that may fail when it runs:\n{warnings}\nRequest those routes from the executable before you deploy it, or set build.bytecode to true",
    cause:
      'The `bun-compile` build has `build.bytecode: "aot"`, and Bun compiled the server but cannot tell that a line works in the executable, such as an `import()` of a computed path or a change to a built-in object.',
    fix: "Request the routes that run the named lines from the executable before you deploy it, or set `build.bytecode` to `true`.",
  },
  HAMUR_E2488: {
    title: "A handler's call goes on after it was answered",
    message: "{step} after {when}; the handler did not run for it",
    cause:
      "A middleware of a handler called `next()` after it had returned or thrown, or a middleware or the check of the input took longer than the request's `timeout`. The caller had its answer, so the handler is not run for it.",
    fix: "Call `next()` before the middleware returns, and return or await its answer. For a slow middleware or check, raise `timeout`.",
  },
  HAMUR_E2489: {
    title: "The platform of the preset offers no stable Node that Hamur runs on",
    message:
      'The "{preset}" preset is refused: {platform} offers no stable Node {minimum} ({newest}, {source}), and Hamur\'s server needs Node {minimum} or newer. {instead}',
    cause:
      "The platform chooses the Node that runs the server, and the newest stable one it offers is older than Hamur's minimum, or its pages name none. The preset was named by `--preset`, `preset` or `HAMUR_PRESET`, or detected from a variable the platform sets in its builds. The build stops before it writes anything.",
    fix: "Build with the preset of a host that runs Node 26, Bun or Workers, such as `node`, `bun`, `vercel` or `cloudflare`. On a host that also runs a container, deploy the image of `hamur build --docker --preset node`, which brings its own Node. A site with no server builds with `hamur generate`. The preset opens again once the platform offers Node 26.",
  },
  HAMUR_E2490: {
    title: "A handler answers rewrite()",
    message:
      "{handler} answered rewrite({target}); a handler has no page to render in its place. Return the rewrite from the route middleware of the page, or from a function of app/ that the page reads",
    cause:
      "A handler, or a middleware of it, returned or threw `rewrite()`. A handler is an address of its own, which a click, a form or another service calls too, and none of them has a page to change. The call fails with status 500; the visitor does not see this text in production.",
    fix: "Return the `rewrite()` from the route middleware of the page, or from a function of `app/` that the page reads, which may call the handler and look at its answer. A handler can answer `redirect()`, `notFound()` or `createError({ status: 401 })`.",
  },
  HAMUR_E2491: {
    title: "A handler comes from another copy of Hamur",
    message:
      "{name} was defined by another copy of hamur. Make the handler and the server resolve hamur to the same installation",
    cause:
      "The server recognises the handler but cannot find its definition in this runtime. Separate installations keep separate handler definitions even when their versions match.",
    fix: "Check for a nested `node_modules/hamur` under the handler or its package. Use the app's installation of `hamur` and declare it as a peer dependency in a shared package. Restart the server.",
  },
  HAMUR_W2492: {
    title: "Two metrics have the same Prometheus name",
    message:
      'metrics: "{skipped}" is left out of the Prometheus endpoint, because "{kept}" is already written there as {name}',
    cause:
      "Two instruments of `useMetrics()` have names that come out the same in the Prometheus format, such as `orders.created` and `orders_created`, so only the first is written.",
    fix: "Rename one of the two instruments.",
  },
} as const satisfies Record<string, DiagnosticRow>
