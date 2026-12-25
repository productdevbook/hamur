import { closing, findCalls, mask, members, parseImports, type Edit } from "../../build/source-scan.ts"
import { literalOf } from "../../scan/page-meta.ts"
import { middlewareCookies, providedNames, redirectStatus } from "./nuxt-names.ts"
import { createErrorKeys, nuxtLinkProps } from "./renames.ts"
import type { FixResult, Match, MigrationRow, MigrationSource, Rewrite, SourceFile, Status } from "./types.ts"

const VUE = "@hamur/adapter-vue"
const APP = "hamur/app"
const SERVER = "hamur/server"
const NO_AUTO_IMPORT = "used without an import; Hamur has no auto-imports"
const RENAMED = "another name"
const ASYNC_DATA_KEY = (name: string): string =>
  `a plain function first needs a key: \`${name}("name", fn)\`; a handler keys itself`

interface Api {
  name: string
  /** The Hamur name, when it is not `name`. */
  to?: string
  from?: string
  /** The Hamur cell, when it is not `to` imported from `from`. */
  hamur?: string
  status: Status
  note?: string
  /** A named transform of `transforms` that rewrites a use without an import. */
  transform?: string
  /** Only a use as a call, `h(`, is a use of the name. */
  call?: true
  /** The packages of the app that add the name: it is not an auto-import without one of them. */
  when?: string[]
}

const code = (text: string): string => `\`${text}\``
const importedFrom = (name: string, from: string): string => `${code(name)} (${code(from)})`
const IDENTIFIER = /^[A-Za-z_$][\w$]*$/

/** The rows of names Nuxt or Nitro imports for the app: one for a use without an import, one per specifier it can be imported from. */
function autoImported(side: "app" | "server" | undefined, specifiers: string[], apis: Api[]): MigrationRow[] {
  return apis.flatMap((api): MigrationRow[] => {
    const global: Match = {
      kind: "global",
      name: api.name,
      ...(side ? { side } : {}),
      ...(api.call ? { call: true as const } : {}),
    }
    const imports = specifiers.map((from): Match => ({ kind: "import", from, name: api.name }))
    if (api.status === "none")
      return [global, ...imports].map((match): MigrationRow => ({
        match,
        hamur: "–",
        status: "none",
        note: api.note,
        ...(api.when && match.kind === "global" ? { when: api.when } : {}),
      }))
    const to = api.to ?? api.name
    const hamur = api.hamur ?? importedFrom(to, api.from!)
    const from = IDENTIFIER.test(to) ? api.from : undefined
    const added: Rewrite | undefined =
      from === undefined
        ? undefined
        : to === api.name
          ? { kind: "add-import", from }
          : { kind: "import", from, name: to }
    const moved: Rewrite | undefined =
      from === undefined ? undefined : to === api.name ? { kind: "import", from } : { kind: "import", from, name: to }
    return [
      {
        match: global,
        hamur,
        status: "manual",
        note: api.note ? `${api.note}; used without an import` : NO_AUTO_IMPORT,
        rewrite: api.transform ? { kind: "transform", name: api.transform } : added,
        ...(api.when ? { when: api.when } : {}),
      },
      ...imports.map((match): MigrationRow => ({ match, hamur, status: api.status, note: api.note, rewrite: moved })),
    ]
  })
}

function elements(list: Array<{ name: string; to?: string; from?: string; note?: string }>): MigrationRow[] {
  return list.map(({ name, to, from, note }): MigrationRow =>
    to && from
      ? {
          match: { kind: "element", name },
          hamur: importedFrom(to, from),
          status: "manual",
          note: note ? `${note}; used without an import` : NO_AUTO_IMPORT,
          rewrite: to === name ? { kind: "add-import", from } : { kind: "import", from, name: to },
        }
      : { match: { kind: "element", name }, hamur: "–", status: "none", note },
  )
}

function configKeys(
  list: Array<{ key: string; to?: string; status: Status; note?: string; remove?: true }>,
): MigrationRow[] {
  return list.map(({ key, to = key, status, note, remove }): MigrationRow =>
    status === "none"
      ? { match: { kind: "config", key }, hamur: "–", status, note, rewrite: remove ? { kind: "remove" } : undefined }
      : {
          match: { kind: "config", key },
          hamur: code(to),
          status,
          note,
          rewrite: status === "same" ? { kind: "key", to } : undefined,
        },
  )
}

/**
 * A Nuxt module and its package: a `modules` entry and a dependency are the same row. The entry becomes the import of `to`,
 * which is a module, or goes when `to` is not one or there is none; `key` is the key of its options, which goes with it.
 */
function modules(
  list: Array<{ name: string; to?: string; module?: false; key?: string; note: string }>,
): MigrationRow[] {
  return list.flatMap(({ name, to, module, key, note }): MigrationRow[] => [
    ...(["module", "dependency"] as const).map((kind): MigrationRow => {
      const rewrite: Rewrite | undefined =
        kind === "dependency" ? undefined : to && module !== false ? { kind: "import", from: to } : { kind: "remove" }
      return to
        ? { match: { kind, name }, hamur: code(to), status: "manual", note, rewrite }
        : { match: { kind, name }, hamur: "–", status: "none", note, rewrite }
    }),
    ...(key
      ? configKeys([{ key, status: "none", note: `the options of ${code(name)}; remove it`, remove: true }])
      : []),
  ])
}

const ROOT_DIRS = ["pages", "layouts", "middleware", "plugins", "composables", "utils", "components", "stores"]
const ROOT_FILES = ["app.vue", "error.vue"]
/** A root middleware file moves into `app/` as the other files of its folder do. */
const inApp = (glob: string): MigrationRow["rewrite"] =>
  glob.startsWith("app/") ? undefined : { kind: "move", to: "app/middleware/{file}" }
const PUBLIC_CONFIG =
  "move its keys under `runtimeConfig.public` in `hamur.config.ts`; read them with `useRuntimeConfig().public`"

const CALLED = new Set(["h", "readonly", "effect"])

const vueApis: Api[] = [
  ...["withCtx", "withDirectives", "withKeys", "withMemo", "withModifiers", "withScopeId"],
  ...[
    "onActivated",
    "onBeforeMount",
    "onBeforeUnmount",
    "onBeforeUpdate",
    "onDeactivated",
    "onErrorCaptured",
    "onMounted",
    "onRenderTracked",
    "onRenderTriggered",
    "onServerPrefetch",
    "onUnmounted",
    "onUpdated",
  ],
  ...[
    "computed",
    "customRef",
    "isProxy",
    "isReactive",
    "isReadonly",
    "isRef",
    "isShallow",
    "markRaw",
    "proxyRefs",
    "reactive",
    "readonly",
    "ref",
    "shallowReactive",
    "shallowReadonly",
    "shallowRef",
    "toRaw",
    "toRef",
    "toRefs",
    "triggerRef",
    "unref",
    "watch",
    "watchEffect",
    "watchPostEffect",
    "watchSyncEffect",
    "onWatcherCleanup",
  ],
  ...["effect", "effectScope", "getCurrentScope", "onScopeDispose"],
  ...[
    "defineComponent",
    "defineAsyncComponent",
    "resolveComponent",
    "getCurrentInstance",
    "h",
    "inject",
    "hasInjectionContext",
    "nextTick",
    "provide",
    "toValue",
    "useModel",
    "useAttrs",
    "useCssModule",
    "useCssVars",
    "useSlots",
    "useTransitionState",
    "useTemplateRef",
    "useShadowRoot",
  ],
].map((name): Api => ({ name, from: "vue", status: "same", ...(CALLED.has(name) ? { call: true as const } : {}) }))

/** Names a module of the app adds to the auto-imports, listed for the modules the trial apps use; each applies when the app depends on one of the packages. */
const moduleApis: Api[] = [
  ...["defineStore", "storeToRefs", "acceptHMRUpdate"].map((name): Api => ({
    name,
    from: "pinia",
    status: "manual",
    note: "added by `@pinia/nuxt`",
    when: ["@pinia/nuxt"],
  })),
  {
    name: "useBreakpoints",
    from: "@vueuse/core",
    status: "manual",
    note: "added by `@vueuse/nuxt`",
    when: ["@vueuse/nuxt"],
  },
  {
    name: "useToast",
    status: "none",
    note: "added by `@nuxt/ui`, which runs through a plugin of your own; see `docs/nuxt-ui.md`",
    when: ["@nuxt/ui"],
  },
  {
    name: "defineShortcuts",
    status: "none",
    note: "added by `@nuxt/ui`, which runs through a plugin of your own; see `docs/nuxt-ui.md`",
    when: ["@nuxt/ui"],
  },
  {
    name: "useColorMode",
    status: "none",
    note: "added by `@nuxtjs/color-mode`; write the composable of `docs/nuxt-ui.md`",
    when: ["@nuxt/ui", "@nuxtjs/color-mode"],
  },
]

const appApis: Api[] = [
  { name: "useFetch", from: VUE, status: "same" },
  { name: "useAsyncData", from: VUE, status: "manual", note: ASYNC_DATA_KEY("useAsyncData") },
  { name: "useLazyFetch", from: VUE, status: "same" },
  { name: "useLazyAsyncData", from: VUE, status: "manual", note: ASYNC_DATA_KEY("useLazyAsyncData") },
  {
    name: "refreshNuxtData",
    hamur: importedFrom("useRouter().refresh", VUE),
    status: "manual",
    note: "a method of the router: `useRouter().refresh(key?)`",
  },
  { name: "useNuxtData", from: VUE, status: "same" },
  {
    name: "clearNuxtData",
    to: "clearAsyncData",
    from: APP,
    status: "manual",
    note: "takes the app first: `clearAsyncData(useApp(), key)`",
  },
  {
    name: "useState",
    from: VUE,
    status: "manual",
    note: 'a key is needed: `useState("name", init)`, or a `defineState` key',
  },
  { name: "clearNuxtState", to: "clearState", from: VUE, status: "manual", note: RENAMED },
  { name: "useCookie", from: VUE, status: "same" },
  { name: "useRoute", from: VUE, status: "same" },
  { name: "useRouter", from: VUE, status: "same" },
  { name: "navigateTo", from: VUE, status: "same" },
  { name: "abortNavigation", from: APP, status: "same" },
  {
    name: "defineNuxtRouteMiddleware",
    to: "defineRouteMiddleware",
    from: APP,
    status: "manual",
    note: "the arguments are `(to, from, { state, app, event })`",
  },
  {
    name: "addRouteMiddleware",
    from: APP,
    status: "manual",
    note: "takes the function and the plugin's `app`: `addRouteMiddleware(fn, { app })`; a named one is imported by the page",
  },
  { name: "onBeforeRouteLeave", from: VUE, status: "same" },
  { name: "onBeforeRouteUpdate", from: VUE, status: "same" },
  { name: "useHead", from: VUE, status: "same" },
  { name: "useSeoMeta", from: VUE, status: "same" },
  { name: "useHeadSafe", from: VUE, status: "same" },
  { name: "useServerHead", from: VUE, status: "same" },
  { name: "useServerSeoMeta", from: VUE, status: "same" },
  { name: "useRuntimeConfig", from: VUE, status: "same" },
  {
    name: "useAppConfig",
    hamur: code("useRuntimeConfig().public"),
    status: "manual",
    note: "the app config is `runtimeConfig.public`",
  },
  { name: "updateAppConfig", status: "none", note: "`runtimeConfig.public` is fixed when the server starts" },
  { name: "defineAppConfig", hamur: code("runtimeConfig.public"), status: "manual", note: PUBLIC_CONFIG },
  { name: "useError", from: VUE, status: "same" },
  { name: "showError", from: VUE, status: "same" },
  { name: "clearError", from: VUE, status: "same" },
  { name: "createError", from: APP, status: "same" },
  {
    name: "NuxtError",
    to: "ErrorPageProps",
    from: APP,
    status: "manual",
    note: "the type of the `error` prop of `app/error.vue`, with `status` and `statusText`",
  },
  { name: "isNuxtError", to: "isHamurError", from: APP, status: "manual", note: RENAMED },
  {
    name: "useNuxtApp",
    to: "useApp",
    from: VUE,
    status: "manual",
    note: "the app holds `state`, `hooks`, `config` and what plugins `provide`, without a `$` before its name",
  },
  {
    name: "defineNuxtPlugin",
    to: "definePlugin",
    from: APP,
    status: "manual",
    note: "`order` and `dependsOn` replace `enforce` and a `01.` file name prefix, which fails the scan",
  },
  {
    name: "onNuxtReady",
    hamur: `the ${code("app:mounted")} hook`,
    status: "manual",
    note: 'listen with `useApp().hooks.hook("app:mounted", fn)`',
  },
  { name: "callOnce", from: VUE, status: "same" },
  { name: "useRequestEvent", from: VUE, status: "same" },
  { name: "useRequestHeaders", from: VUE, status: "same" },
  { name: "useRequestHeader", from: VUE, status: "same" },
  { name: "useRequestURL", from: VUE, status: "same" },
  { name: "useRequestFetch", from: VUE, status: "same" },
  { name: "$fetch", from: APP, status: "same" },
  { name: "useId", from: VUE, status: "same" },
  { name: "onPrehydrate", from: VUE, status: "same" },
  { name: "usePreviewMode", from: VUE, status: "same" },
  { name: "useLoadingIndicator", from: VUE, status: "same" },
  { name: "useRouteAnnouncer", from: VUE, status: "same" },
  { name: "setPageLayout", from: VUE, status: "manual", note: "the props go in `{ props }`" },
  {
    name: "definePageMeta",
    hamur: code("export const meta"),
    status: "manual",
    note: 'a plain object that `satisfies PageMeta`, in a `<script lang="ts">` block of its own',
    transform: "pageMeta",
  },
  { name: "defineNuxtComponent", status: "none", note: "write a plain component with `defineComponent` of `vue`" },
  { name: "prefetchComponents", status: "none", note: "import the component where it is used" },
  { name: "preloadComponents", status: "none", note: "import the component where it is used" },
  {
    name: "preloadRouteComponents",
    hamur: importedFrom("useRouter().prefetch", VUE),
    status: "manual",
    note: "pass `{ data: false }` to load the chunks only",
  },
  { name: "defineNuxtLink", to: "defineLink", from: VUE, status: "manual", note: "a `Link` with its own defaults" },
  { name: "useLink", from: VUE, status: "manual", note: "takes `(to, options?)` and gives a `LinkSlot`" },
  { name: "reloadNuxtApp", to: "reloadApp", from: APP, status: "manual", note: RENAMED },
  { name: "prerenderRoutes", from: APP, status: "manual", note: "takes the paths as arguments, not an array" },
  { name: "useHydration", from: APP, status: "manual", note: "takes the app first, in an app plugin" },
  { name: "definePayloadReducer", from: APP, status: "manual", note: "takes the app first, in an app plugin" },
  { name: "definePayloadReviver", from: APP, status: "manual", note: "takes the app first, in an app plugin" },
]

const serverApis: Api[] = [
  {
    name: "defineEventHandler",
    to: "defineHandler",
    from: SERVER,
    status: "manual",
    note: "a handler with a `route` and a `method`, exported from `server/index.ts`",
  },
  {
    name: "defineCachedEventHandler",
    to: "defineHandler",
    from: SERVER,
    status: "manual",
    note: "a `GET` handler with a `route` and `cache`; a `Response` answer is cached by a route rule's `cache` on its path",
  },
  { name: "defineCachedFunction", from: SERVER, status: "same" },
  {
    name: "defineNitroPlugin",
    to: "definePlugin",
    from: SERVER,
    status: "manual",
    note: "listed in `plugins` of `defineServer`",
  },
  {
    name: "defineWebSocketHandler",
    to: "defineHandler",
    from: SERVER,
    status: "manual",
    note: "a handler with a `route` and `websocket`",
  },
  {
    name: "defineNitroErrorHandler",
    to: "defineErrorHandler",
    from: SERVER,
    status: "manual",
    note: "`error` of `defineServer`; it returns a `Response`",
  },
  {
    name: "defineRenderHandler",
    from: SERVER,
    status: "manual",
    note: "`render` of `defineServer`; it wraps the answer of a page",
  },
  {
    name: "fromNodeMiddleware",
    to: "fromNodeHandler",
    from: SERVER,
    status: "manual",
    note: "the body of a handler, not a middleware",
  },
  {
    name: "useNitroApp",
    hamur: importedFrom("definePlugin", SERVER),
    status: "manual",
    note: "a server plugin gets `hooks`; list it in `plugins` of `defineServer`",
  },
  { name: "useRuntimeConfig", from: SERVER, status: "same" },
  { name: "useStorage", from: SERVER, status: "same" },
  {
    name: "useSession",
    from: SERVER,
    status: "manual",
    note: "takes `(event, { password? })`; without a password `HAMUR_KEY` seals it",
  },
  { name: "getQuery", from: SERVER, status: "same" },
  { name: "getValidatedQuery", from: SERVER, status: "same" },
  { name: "getRouterParam", from: SERVER, status: "same" },
  { name: "getRouterParams", from: SERVER, status: "same" },
  { name: "readBody", from: SERVER, status: "same" },
  { name: "readValidatedBody", from: SERVER, status: "same" },
  {
    name: "readRawBody",
    to: "readBodyBytes",
    from: SERVER,
    status: "manual",
    note: "returns `Uint8Array | undefined`, not a string",
  },
  { name: "readMultipartFormData", to: "readFormData", from: SERVER, status: "manual", note: "returns `FormData`" },
  { name: "getRequestHeader", from: SERVER, status: "same" },
  { name: "getRequestHeaders", from: SERVER, status: "same" },
  { name: "setResponseHeader", to: "setHeader", from: SERVER, status: "manual", note: RENAMED },
  { name: "setResponseHeaders", to: "setHeaders", from: SERVER, status: "manual", note: RENAMED },
  { name: "appendResponseHeader", to: "appendHeader", from: SERVER, status: "manual", note: RENAMED },
  { name: "setResponseStatus", from: SERVER, status: "same" },
  { name: "getCookie", from: SERVER, status: "same" },
  { name: "setCookie", from: SERVER, status: "same" },
  { name: "deleteCookie", from: SERVER, status: "same" },
  { name: "sendRedirect", from: SERVER, status: "manual", note: "returns a `Response`: return it" },
  { name: "createError", from: SERVER, status: "same" },
  { name: "getRequestURL", from: SERVER, status: "same" },
  { name: "getRequestIP", from: SERVER, status: "same" },
  { name: "$fetch", from: SERVER, status: "same" },
]

const METHODS = ["get", "post", "put", "patch", "delete", "head", "options", "connect", "trace"]
const RESERVED = new Set(
  "await break case catch class const continue debugger default delete do else enum export extends false finally for function if implements import in instanceof interface let new null package private protected public return static super switch this throw true try typeof var void while with yield".split(
    " ",
  ),
)
/** Nitro route files of a method no `Request` can have. */
const REFUSED_ROUTES = "server/{api,routes}/**/*.{connect,trace}.{ts,mts,cts,js,mjs,cjs}"
const capital = (word: string): string => word[0]!.toUpperCase() + word.slice(1)

/** A Nitro route file's route, method and handler name: `server/api/users/[id].get.ts` is `GET /api/users/:id`, `getApiUsersId`; `[...path]` is `**:path`. */
export function routeOf(path: string): { route: string; method: string; name: string } | undefined {
  const file = /^server\/(?:(api)\/|routes\/)(.+)\.[cm]?[jt]s$/.exec(path)
  if (!file) return undefined
  let rest = (file[1] ? "api/" : "") + file[2]!
  const suffix = new RegExp(`\\.(${METHODS.join("|")})$`).exec(rest)
  if (suffix) rest = rest.slice(0, suffix.index)
  const segments = rest.split("/")
  if (segments.at(-1) === "index") segments.pop()
  const route: string[] = []
  const words: string[] = []
  for (const segment of segments) {
    const catchAll = /^\[\.\.\.([A-Za-z_$][\w$]*)\]$/.exec(segment)
    if (catchAll) {
      route.push(`**:${catchAll[1]}`)
      words.push(catchAll[1]!)
      continue
    }
    const written = segment.replace(/\[([A-Za-z_$][\w$]*)\]/g, ":$1")
    if (/[[\]]/.test(written)) return undefined
    route.push(written)
    words.push(...segment.split(/[^A-Za-z0-9]+/).filter(Boolean))
  }
  const camel = words.map(capital).join("")
  let name = suffix ? suffix[1]! + camel : camel.replace(/^./, (first) => first.toLowerCase())
  if (!name || /^\d/.test(name) || RESERVED.has(name)) name = `route${camel}`
  return { route: `/${route.join("/")}`, method: suffix ? suffix[1]!.toUpperCase() : "*", name }
}

const IDENTIFIER_AT = /^[A-Za-z_$][\w$]*/

/** The function written in place between `from` and `to`: where its parameters are, the one it takes, and where it ends. */
function handlerAt(
  masked: string,
  source: string,
  from: number,
  to: number,
): { params: { start: number; end: number }; param?: string; end: number } | undefined {
  const at = from + masked.slice(from, to).search(/\S/)
  let end = to
  while (end > at && /[\s,]/.test(masked[end - 1]!)) end--
  const text = masked.slice(at, end)
  let params: { start: number; end: number }
  const bare = /^(?:async\s+)?([A-Za-z_$][\w$]*)\s*=>/.exec(text)
  const parens = /^(?:async\s*)?\(|^(?:async\s+)?function\b\s*\*?\s*(?:[A-Za-z_$][\w$]*)?\s*\(/.exec(text)
  if (bare && !parens) {
    const start = at + bare[0].indexOf(bare[1]!, bare[0].startsWith("async") ? 5 : 0)
    return { params: { start, end: start + bare[1]!.length }, param: bare[1]!, end }
  }
  if (!parens) return undefined
  const open = at + parens[0].length - 1
  const close = closing(masked, open)
  if (close === -1 || (!parens[0].includes("function") && !/^\s*=>/.test(masked.slice(close + 1)))) return undefined
  params = { start: open, end: close + 1 }
  const inside = masked.slice(open + 1, close).trim()
  if (!inside) return { params, end }
  const name = IDENTIFIER_AT.exec(inside)?.[0]
  if (
    !name ||
    !/^\s*(?::[\s\S]*)?$/.test(inside.slice(name.length)) ||
    source.slice(open + 1, close).trim() !== masked.slice(open + 1, close).trim()
  )
    return undefined
  return { params, param: name, end }
}

/** The `export default defineEventHandler(…)` of a Nitro file: where `export`, the callee and the parenthesis are, and the function written in place as its argument. */
function defaultHandler(source: string, masked: string) {
  const callees = new Set(["defineEventHandler"])
  for (const statement of parseImports(source, masked)) {
    if (statement.specifier === "h3" || statement.specifier === "nuxt/server")
      for (const binding of statement.bindings)
        if (binding.imported === "defineEventHandler") callees.add(binding.local)
  }
  const exported = new RegExp(
    `(?<![\\w$.])export\\s+default\\s+(${[...callees].map((name) => name.replace(/\$/g, "\\$")).join("|")})\\s*\\(`,
  ).exec(masked)
  if (!exported) return undefined
  const open = exported.index + exported[0].length - 1
  const close = closing(masked, open)
  const fn = close === -1 ? undefined : handlerAt(masked, source, open + 1, close)
  return { start: exported.index, callee: exported.index + exported[0].lastIndexOf(exported[1]!), open, fn }
}

/** A Nitro route file's `export default defineEventHandler(fn)` becomes a named raw handler with its `route`, for the door. */
function route(file: SourceFile): FixResult {
  const leave = (reason: string): FixResult => ({ edits: [], left: [{ at: 0, reason }] })
  const shape = routeOf(file.path)
  if (!shape)
    return leave("the file name is not a route Hamur can write; write `defineHandler({ route, raw: true })` by hand")
  const { source, masked } = file
  const exported = defaultHandler(source, masked)
  if (!exported)
    return leave(
      "the default export is not `defineEventHandler(…)`; write `defineHandler({ route, raw: true })` by hand",
    )
  const { start, callee, open, fn: handler } = exported
  if (!handler)
    return leave(
      "the handler is not a function of the event written in place; write `defineHandler({ route, raw: true, handler })` by hand",
    )
  const edits: Edit[] = [
    { start, end: callee, text: `export const ${shape.name} = ` },
    {
      start: open + 1,
      end: open + 1,
      text: `{ route: ${JSON.stringify(shape.route)}, method: ${JSON.stringify(shape.method)}, raw: true, handler: `,
    },
  ]
  if (handler.param !== undefined)
    edits.push({ ...handler.params, text: `(_, { event${handler.param === "event" ? "" : `: ${handler.param}`} })` })
  edits.push({ start: handler.end, end: handler.end, text: " }" })
  return { edits, left: [], door: [shape.name] }
}

/** A Nitro middleware's `export default defineEventHandler((event) => …)` becomes `defineMiddleware(({ event }) => …)`, for `middleware` of the door. */
function step(file: SourceFile): FixResult {
  const { source, masked } = file
  const names: FixResult["names"] = {
    defineEventHandler: {
      to: "defineMiddleware",
      from: SERVER,
      note: "a step before each request takes `({ event })`; it goes in `middleware` of `defineServer`",
    },
  }
  const handler = defaultHandler(source, masked)?.fn
  if (!handler)
    return {
      edits: [],
      left: [
        {
          at: 0,
          reason:
            "the default export is not `defineEventHandler` of a function written in place; write `defineMiddleware` by hand",
        },
      ],
      names,
    }
  const { params, param } = handler
  return {
    edits: param === undefined ? [] : [{ ...params, text: `({ event${param === "event" ? "" : `: ${param}`} })` }],
    left: [],
    names,
    middleware: true,
  }
}

/**
 * A Nuxt middleware name in the meta becomes an import of `middleware/<name>` beside the pages folder, the binding in
 * its place; `imports` is the import lines, each ending in a newline.
 */
function middlewareImports(path: string, written: string, value: unknown): { meta: string; imports: string } {
  const named = (value as { middleware?: unknown }).middleware
  const names = typeof named === "string" ? [named] : Array.isArray(named) ? named : []
  if (!names.length || !names.every((name): name is string => typeof name === "string"))
    return { meta: written, imports: "" }
  const segments = path.split("/")
  const depth = segments.length - 1 - segments.indexOf("pages")
  const bindings = names.map((name) => name.replace(/[^A-Za-z0-9]+(.)?/g, (_, next: string = "") => next.toUpperCase()))
  const masked = mask(written, { jsx: false })
  const span = members(masked, 0, closing(masked, 0))
    .map(({ start, end }) => {
      const at = start + masked.slice(start, end).search(/\S/)
      const key = /^(?:middleware|"middleware"|'middleware')\s*:\s*/.exec(written.slice(at, end))
      return key && { start: at + key[0].length, end: start + written.slice(start, end).trimEnd().length }
    })
    .find((found) => found)
  if (!span) return { meta: written, imports: "" }
  return {
    meta: `${written.slice(0, span.start)}[${bindings.join(", ")}]${written.slice(span.end)}`,
    imports: names
      .map((name, at) => `import ${bindings[at]} from "${"../".repeat(depth)}middleware/${name}";\n`)
      .join(""),
  }
}

/** `definePageMeta({ … })` in `<script setup>` becomes `export const meta = { … } satisfies PageMeta` in a `<script>` block of its own. */
function pageMeta(file: SourceFile): FixResult {
  const result: FixResult = { edits: [], left: [] }
  const { source, masked } = file
  const calls = file.code.flatMap((block) =>
    findCalls(masked.slice(block.start, block.end), ["definePageMeta"]).map((call) => ({
      block,
      start: block.start + call.start,
      open: block.start + call.open,
      close: block.start + call.close,
    })),
  )
  for (const call of calls) {
    const leave = (reason: string) => result.left.push({ at: call.start, reason })
    const element = source.lastIndexOf("<script", call.block.start)
    if (!file.path.endsWith(".vue") || !/\bsetup\b/.test(source.slice(element, call.block.start)))
      leave("not in the `<script setup>` of a page; move it by hand")
    else if (file.code.length > 1)
      leave("the page has a `<script>` block besides `<script setup>`; move the meta into it by hand")
    else if (calls.length > 1) leave("the page calls `definePageMeta` more than once; merge them by hand")
    else {
      const written = source.slice(call.open + 1, call.close).trim()
      const value = written.startsWith("{") ? literalOf(`:${written}}`) : undefined
      if (value === undefined) {
        leave("the meta is not a literal; move it by hand")
        continue
      }
      const { meta, imports } = middlewareImports(file.path, written, value)
      let end = call.close + 1
      end += /^[ \t]*;?/.exec(masked.slice(end))![0].length
      const start = source.lastIndexOf("\n", call.start - 1) + 1
      const eol = source.indexOf("\n", end)
      const whole =
        /^[ \t]*$/.test(source.slice(start, call.start)) && eol !== -1 && /^[ \t\r]*$/.test(source.slice(end, eol))
      result.edits.push(whole ? { start, end: eol + 1, text: "" } : { start: call.start, end, text: "" })
      const body = call.block.lang.startsWith("ts")
        ? `import type { PageMeta } from "hamur/app";\n${imports}\nexport const meta = ${meta} satisfies PageMeta;`
        : `${imports}${imports ? "\n" : ""}export const meta = ${meta};`
      result.edits.push({
        start: element,
        end: element,
        text: `<script${call.block.lang === "js" ? "" : ` lang="${call.block.lang}"`}>\n${body}\n</script>\n\n`,
      })
    }
  }
  return result
}

/** `<NuxtLayout>` goes and its children stay, one level less indented; a layout named on it is left. */
function layout(file: SourceFile): FixResult {
  const result: FixResult = { edits: [], left: [] }
  const { source, masked } = file
  const line = (start: number, end: number) => {
    const from = source.lastIndexOf("\n", start - 1) + 1
    const eol = source.indexOf("\n", end)
    const to = eol === -1 ? source.length : eol
    return { from, to, alone: /^[ \t]*$/.test(source.slice(from, start)) && /^[ \t\r]*$/.test(source.slice(end, to)) }
  }
  const cut = (start: number, end: number) => {
    const at = line(start, end)
    return at.alone ? { start: at.from, end: Math.min(at.to + 1, source.length), text: "" } : { start, end, text: "" }
  }
  for (const range of file.template) {
    const tags = [...masked.slice(range.start, range.end).matchAll(/<(\/?)(?:NuxtLayout|nuxt-layout)(?=[\s/>])/g)].map(
      (tag) => {
        const at = range.start + tag.index
        const end = masked.indexOf(">", at) + 1
        return { at, end, closing: tag[1] === "/", self: masked[end - 2] === "/" }
      },
    )
    let depth = 0
    let open: (typeof tags)[number] | undefined
    for (const tag of tags) {
      if (!tag.end) break
      if (tag.closing) {
        if (--depth > 0 || !open) continue
        const first = line(open.at, open.end)
        const last = line(tag.at, tag.end)
        result.edits.push(cut(open.at, open.end), cut(tag.at, tag.end))
        if (!first.alone || !last.alone) continue
        const indent = (from: number) => /^[ \t]*/.exec(source.slice(from))![0].length
        const children = source.slice(first.to + 1, last.from).split("\n")
        const filled = children.filter((child) => child.trim())
        const by = filled.length
          ? indent(first.to + 1 + source.slice(first.to + 1, last.from).indexOf(filled[0]!)) - indent(first.from)
          : 0
        if (by <= 0 || filled.some((child) => /^[ \t]*/.exec(child)![0].length < by)) continue
        let at = first.to + 1
        for (const child of children) {
          if (child.trim()) result.edits.push({ start: at, end: at + by, text: "" })
          at += child.length + 1
        }
        continue
      }
      if (depth++ > 0) {
        result.left.push({ at: tag.at, reason: "a `<NuxtLayout>` inside another; remove it by hand" })
        if (tag.self) depth--
        continue
      }
      const name = /^<[\w-]+/.exec(masked.slice(tag.at))![0]
      if (masked.slice(tag.at + name.length, tag.self ? tag.end - 2 : tag.end - 1).trim()) {
        result.left.push({
          at: tag.at,
          reason: "a layout named or given props here goes in `meta.layout` of the pages; remove the element by hand",
        })
        open = undefined
        if (tag.self) depth--
        continue
      }
      if (tag.self) {
        depth--
        result.edits.push(cut(tag.at, tag.end))
        continue
      }
      open = tag
    }
  }
  return result
}

const REMOVE = "remove it"

/** What a Nuxt 3 or 4 app uses, and its Hamur equivalent. `apps/web/content/15.1-migrating-from-nuxt.md` agrees row by row (`nuxt.test.ts`). */
export const nuxt: MigrationSource = {
  id: "nuxt",
  name: "Nuxt",
  config: ["nuxt.config.ts", "nuxt.config.mts", "nuxt.config.js", "nuxt.config.mjs"],
  packages: ["nuxt"],
  dirs: ["app", ...ROOT_DIRS, ...ROOT_FILES, "app.config.ts", "server", "shared"],
  skip: ["node_modules", ".nuxt", ".output", "dist"],
  specifiers:
    /^(?:#app|#imports|#build|#components|#head|#internal|#vue-router|nuxt|nitropack|h3)(?:\/|$)|^@nuxt\/|^@nuxtjs\/|^nuxt-/,
  leave: [REFUSED_ROUTES],
  rows: [
    {
      match: { kind: "file", glob: "nuxt.config.ts" },
      hamur: code("hamur.config.ts"),
      status: "same",
      rewrite: { kind: "move", to: "hamur.config.ts" },
    },
    ...["plugins/*", "app/plugins/*"].map((glob): MigrationRow => ({
      match: { kind: "file", glob },
      hamur: code("app/plugins/{unnumbered}"),
      status: "manual",
      note: "a number prefix in a plugin file name fails the scan and is dropped; the order is `dependsOn` or `order` in `definePlugin` now",
      rewrite: { kind: "move", to: "app/plugins/{unnumbered}" },
    })),
    ...["middleware/*.global.*", "app/middleware/*.global.*"].map((glob): MigrationRow => ({
      match: { kind: "file", glob },
      hamur: `${code("middleware")} of ${code("app/pages/_meta.ts")}`,
      status: "manual",
      note: "a file name no longer makes a middleware global; import it in `app/pages/_meta.ts`, in the order it runs",
      rewrite: inApp(glob),
    })),
    ...["middleware/*.client.*", "app/middleware/*.client.*"].map((glob): MigrationRow => ({
      match: { kind: "file", glob },
      hamur: code("if (import.meta.server) return"),
      status: "manual",
      note: "a file suffix no longer limits a middleware to the browser; drop `.client` from the name and return early on the server",
      rewrite: inApp(glob),
    })),
    ...ROOT_DIRS.map((dir): MigrationRow => ({
      match: { kind: "file", glob: `${dir}/**` },
      hamur: code(`app/${dir}/`),
      status: "same",
      rewrite: { kind: "move", to: `app/${dir}/{path}` },
    })),
    ...ROOT_FILES.map((file): MigrationRow => ({
      match: { kind: "file", glob: file },
      hamur: code(`app/${file}`),
      status: "same",
      rewrite: { kind: "move", to: `app/${file}` },
    })),
    ...["app.config.ts", "app/app.config.ts"].map((glob): MigrationRow => ({
      match: { kind: "file", glob },
      hamur: code("runtimeConfig.public"),
      status: "manual",
      note: PUBLIC_CONFIG,
    })),
    {
      match: { kind: "file", glob: REFUSED_ROUTES },
      hamur: "–",
      status: "none",
      note: "CONNECT and TRACE cannot be a route's method: Hamur answers them with 501; delete this file",
    },
    ...["server/api/**", "server/routes/**"].map((glob): MigrationRow => ({
      match: { kind: "file", glob },
      hamur: code("server/index.ts"),
      status: "manual",
      note: "a route is a `defineHandler` with a `route` and a `method`; a file name carries no path",
      rewrite: { kind: "transform", name: "route" },
    })),
    ...["middleware", "plugins"].map((list): MigrationRow => ({
      match: { kind: "file", glob: `server/${list}/**` },
      hamur: `${code(list)} of ${code("defineServer")}`,
      status: "manual",
      note: "listed in `server/index.ts`, in the order written",
      ...(list === "middleware" ? { rewrite: { kind: "transform" as const, name: "step" } } : {}),
    })),
    ...[
      ["statusCode", "status"],
      ["statusMessage", "statusText"],
    ].map(([name, to]): MigrationRow => ({
      match: { kind: "property", name: name! },
      hamur: code(to!),
      status: "manual",
      note: `the errors of Hamur, and the JSON body of an API's error, have \`${to}\`; another package's object keeps its own name`,
    })),
    {
      match: { kind: "dependency", name: "nuxt" },
      hamur: `${code("hamur")}, ${code(VUE)}`,
      status: "manual",
      note: `${code("bun remove nuxt")}, then ${code(`bun add hamur ${VUE}`)}`,
    },
    ...autoImported(
      undefined,
      ["nuxt/config"],
      [{ name: "defineNuxtConfig", to: "defineConfig", from: "hamur", status: "manual", note: RENAMED }],
    ),
    ...autoImported("app", ["#imports", "#app", "nuxt/app"], appApis),
    ...autoImported("app", ["#imports"], vueApis),
    ...autoImported("app", ["#imports"], moduleApis),
    ...autoImported("server", ["h3", "nuxt/server"], serverApis),
    {
      match: { kind: "element", name: "NuxtLayout" },
      hamur: code("meta.layout"),
      status: "manual",
      note: "layouts apply by name, from `meta.layout`; the element goes and its children stay",
      rewrite: { kind: "transform", name: "layout" },
    },
    ...elements([
      { name: "NuxtLink", to: "Link", from: VUE, note: RENAMED },
      { name: "NuxtPage", to: "Outlet", from: VUE, note: RENAMED },
      { name: "ClientOnly", to: "ClientOnly", from: VUE },
      { name: "DevOnly", to: "DevOnly", from: VUE },
      { name: "NuxtErrorBoundary", to: "ErrorBoundary", from: VUE, note: "its `fallback` gets `{ error, reset }`" },
      { name: "NuxtLoadingIndicator", to: "LoadingIndicator", from: VUE, note: RENAMED },
      { name: "NuxtRouteAnnouncer", to: "RouteAnnouncer", from: VUE, note: RENAMED },
      { name: "NuxtTime", to: "Time", from: VUE, note: RENAMED },
      {
        name: "NuxtImg",
        to: "Img",
        from: "@hamur/image/vue",
        note: "with `@hamur/image` in `use`; `alt` is required",
      },
      {
        name: "NuxtPicture",
        to: "Picture",
        from: "@hamur/image/vue",
        note: "with `@hamur/image` in `use`; `alt` is required",
      },
      { name: "NuxtIsland", to: "ServerIsland", from: VUE, note: "for a component of `app/server-islands/`" },
      { name: "NuxtClientFallback", to: "ClientFallback", from: VUE, note: RENAMED },
    ]),
    ...configKeys([
      { key: "ssr", status: "same" },
      ...[
        "baseURL",
        "buildAssetsDir",
        "head",
        "rootId",
        "cdnURL",
        "keepalive",
        "pageTransition",
        "layoutTransition",
      ].map((key) => ({ key: `app.${key}`, status: "same" as const })),
      ...["routeRules", "devServer", "srcDir", "serverDir", "buildDir", "rootDir", "dev", "ignore", "ignorePrefix"].map(
        (key) => ({ key, status: "same" as const }),
      ),
      { key: "modules", to: "use", status: "same" as const },
      ...["image", "i18n"].map((key) => ({
        key,
        status: "manual" as const,
        note: `pass its options to the module: \`${key}({ … })\` in \`use\``,
      })),
      ...["$development", "$production", "$test", "$env"].map((key) => ({
        key,
        to: "defineConfig(({ mode, dev, test }) => ({ … }))",
        status: "manual" as const,
        note: "export a function and read the context: `defineConfig(({ dev, mode }) => ({ … }))`",
      })),
      ...["dir.pages", "dir.layouts", "dir.middleware"].map((key) => ({ key, status: "same" as const })),
      {
        key: "extends",
        to: "use",
        status: "manual",
        note: 'import the layer and list it in `use`: `import base from "./layers/base/hamur.config.ts"` and `use: [base()]`; a `github:`, `gitlab:` or URL layer is a dependency: `bun add github:owner/repo`, then import its package',
      },
      { key: "appConfig", to: "runtimeConfig.public", status: "manual", note: PUBLIC_CONFIG },
      {
        key: "alias",
        to: "imports",
        status: "manual",
        note: 'add the entries to "imports" in package.json ("#name/*": "./path/*")',
      },
      {
        key: "css",
        to: "app/app.vue",
        status: "manual",
        note: 'import each stylesheet in the `<script>` of `app/app.vue` (`import "modern-normalize"`)',
      },
      {
        key: "plugins",
        to: "app/plugins/",
        status: "manual",
        note: 'put each plugin in `app/plugins/`, or re-export it from a file there (`export { default } from "@acme/analytics/plugin"`)',
      },
      { key: "hooks", status: "manual", note: "build hooks, whose names differ from Nuxt's" },
      {
        key: "runtimeConfig",
        status: "manual",
        note: 'a `NUXT_` variable no longer replaces a key: declare each one in `app/env.ts` and write `env("NAME")` as the value',
      },
      {
        key: "devtools",
        status: "none",
        note: "its options go in the call of a module: `bun add -d @hamur/devtools`, then `devtools({ … })` in `use`",
        remove: true,
      },
      {
        key: "nitro",
        to: "server",
        status: "manual",
        note: "Nitro's keys have no single place; see the rows of the keys under it",
      },
      ...["preset", "prerender", "scheduledTasks"].map((key) => ({
        key: `nitro.${key}`,
        to: key,
        status: "same" as const,
      })),
      ...["storage", "devStorage"].map((key) => ({
        key: `nitro.${key}`,
        to: key,
        status: "manual" as const,
        note: 'write each mount as a driver call from `hamur/storage`: `{ driver: "redis", url }` is `redis({ url })`',
      })),
      { key: "nitro.serverAssets", to: "server/assets/", status: "manual", note: "a folder, not a key" },
      ...["vite", "webpack", "builder", "build", "esbuild", "optimization"].map((key) => ({
        key,
        to: "build",
        status: "manual" as const,
        note: "`build` holds `Bun.build` options, not Vite or webpack",
      })),
      {
        key: "postcss",
        to: "cssCompilers.postcss",
        status: "manual",
        note: "with `@hamur/css` in `use`; `plugins` takes plugin instances",
      },
      {
        key: "sourcemap",
        to: "build.sourcemap",
        status: "manual",
        note: 'one of `"none"`, `"linked"` or `"external"`',
      },
      ...["typescript.strict", "typescript.tsConfig"].map((key) => ({ key, status: "same" as const })),
      { key: "typescript.typeCheck", to: "build.typecheck", status: "same" },
      { key: "experimental.viewTransition", to: "app.viewTransition", status: "same" },
      { key: "experimental.componentIslands", to: "islands", status: "same" },
      {
        key: "experimental.envExpansion",
        status: "none",
        note: 'write `env("NAME")` for a value read from the environment',
      },
      {
        key: "experimental.typedPages",
        status: "none",
        note: "route names and params are typed after `hamur typegen`, with no flag",
      },
      {
        key: "features.inlineStyles",
        to: "build.inlineStyles",
        status: "manual",
        note: "a number of bytes, not a boolean",
      },
      { key: "features.devLogs", to: "devServer.ssrLogs", status: "same" },
      { key: "imports", status: "none", note: "import each name in the file that uses it" },
      { key: "components", status: "none", note: "import each component in the file that uses it" },
      ...["dir.pages", "dir.layouts", "dir.middleware"].map((key) => ({ key, status: "same" as const })),
      { key: "logLevel", status: "manual", note: '`"verbose"` is `"debug"`' },
      { key: "debug", status: "manual", note: "`true`, or an object of `hooks`, `templates` and `modules`" },
      { key: "compatibilityDate", status: "none", note: "remove it; Hamur has no compatibility date", remove: true },
      ...[
        "experimental",
        "features",
        "future",
        "telemetry",
        "vue",
        "unhead",
        "test",
        "theme",
        "typesDir",
        "analyzeDir",
        "appId",
        "buildId",
        "pages",
        "router",
        "dir",
        "extensions",
        "watch",
        "watchers",
      ].map((key) => ({ key, status: "none" as const, note: REMOVE, remove: true as const })),
    ]),
    ...modules([
      {
        name: "@nuxt/image",
        to: "@hamur/image",
        note: "`bun add @hamur/image`; `<NuxtImg>` becomes `Img` of `@hamur/image/vue`",
      },
      { name: "@nuxt/fonts", to: "@hamur/fonts", note: "`bun add @hamur/fonts`; its options stay under `fonts`" },
      {
        name: "@nuxt/icon",
        to: "@hamur/icon",
        note: "`bun add @hamur/icon`; `Icon` is imported from `@hamur/icon/vue`",
      },
      {
        name: "@nuxt/scripts",
        to: "@hamur/scripts",
        note: "`bun add @hamur/scripts`; `useScript` is imported from `@hamur/scripts/vue`",
      },
      {
        name: "@nuxt/content",
        to: "@hamur/content",
        note: "`bun add @hamur/content`; collections stay in `content.config.ts`",
      },
      { name: "@nuxtjs/i18n", to: "@hamur/i18n", note: "`bun add @hamur/i18n`; messages use ICU MessageFormat" },
      {
        name: "nuxt-og-image",
        to: "@hamur/og-image",
        note: "`bun add @hamur/og-image`; `defineOgImage` is imported from `@hamur/og-image/vue`",
      },
      {
        name: "@vite-pwa/nuxt",
        to: "@hamur/pwa",
        note: "`bun add @hamur/pwa`; `usePwa` is imported from `@hamur/pwa/vue`",
      },
      { name: "@nuxt/devtools", to: "@hamur/devtools", note: "`bun add @hamur/devtools`; the module is the panel" },
      {
        name: "@nuxt/test-utils",
        to: "@hamur/test-utils",
        module: false,
        note: "`bun add @hamur/test-utils`; tests run under `bun test`",
      },
      {
        name: "nuxt-auth-utils",
        to: "@hamur/auth",
        note: "`bun add @hamur/auth`; the session helpers come from `@hamur/auth/server`",
      },
      ...["@nuxtjs/robots", "@nuxtjs/sitemap", "nuxt-schema-org", "nuxt-link-checker", "nuxt-seo"].map((name) => ({
        name,
        to: "@hamur/seo",
        note: "`bun add @hamur/seo`; its options go under `seo`",
      })),
      {
        name: "@nuxtjs/tailwindcss",
        note: "`bun add -d @hamur/tailwind` and list it in `use`; see `docs/styling.md`",
      },
      {
        name: "@pinia/nuxt",
        to: "pinia",
        module: false,
        key: "pinia",
        note: "`pinia` runs from an app plugin that you write, see `docs/recipes/pinia.md`",
      },
      {
        name: "@nuxt/ui",
        key: "ui",
        note: "does not run; its components run through a Bun plugin of your own, see `docs/nuxt-ui.md`",
      },
      {
        name: "@nuxt/eslint",
        key: "eslint",
        note: "no `.nuxt/eslint.config.mjs`; build the config with `createConfigForNuxt`, see `docs/nuxt-ui.md`#eslint",
      },
      { name: "@vueuse/nuxt", note: "no Hamur counterpart; import from `@vueuse/core` where it is used" },
      {
        name: "@nuxtjs/color-mode",
        key: "colorMode",
        note: "write the `useColorMode` composable of `docs/nuxt-ui.md`, which keeps the key `nuxt-color-mode`",
      },
    ]),
  ],
  transforms: { route, step, pageMeta, layout },
  renames: { createErrorKeys, nuxtLinkProps, redirectStatus, providedNames, middlewareCookies },
}
