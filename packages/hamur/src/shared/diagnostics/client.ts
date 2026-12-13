import type { DiagnosticRow } from "./row.ts"

export const HAMUR_W3001 = {
  code: "HAMUR_W3001",
  message: "meta.{key} of {to} is not {forms}; ignored",
} as const

export const HAMUR_W3002 = {
  code: "HAMUR_W3002",
  message: "{plan}Transition on {route} needs an element: the update added or removed none",
} as const

export const HAMUR_W3003 = {
  code: "HAMUR_W3003",
  message: 'Link target "{scheme}:…" blocked by app.linkProtocols',
} as const

export const HAMUR_W3004 = {
  code: "HAMUR_W3004",
  message: "RouteAnnouncer is rendered more than once; only the first announces",
} as const

export const HAMUR_W3005 = {
  code: "HAMUR_W3005",
  message: "{name} without {root} in the same head entry is ignored",
} as const

export const HAMUR_W3006 = {
  code: "HAMUR_W3006",
  message: "useHeadSafe dropped {where}: {reason}",
} as const

export const HAMUR_W3007 = {
  code: "HAMUR_W3007",
  message: 'async data "{key}" is used inside a never-hydrated component and outside one; it stays in the payload',
} as const

export const HAMUR_W3008 = {
  code: "HAMUR_W3008",
  message: 'payload type "{name}" has no reviver; the value stays plain data',
} as const

export const HAMUR_W3010 = {
  code: "HAMUR_W3010",
  message: "Link received {prop}; write {replacement}",
} as const

export const HAMUR_W3011 = {
  code: "HAMUR_W3011",
  message:
    "setPageLayout() during the server render changes nothing: the layout has rendered; call it in route middleware",
} as const

export const HAMUR_W3012 = {
  code: "HAMUR_W3012",
  message: "disableScrollHandling() was called outside a navigation",
} as const

export const HAMUR_W3013 = {
  code: "HAMUR_W3013",
  message: "navigateTo() open is ignored on the server",
} as const

export const HAMUR_W3014 = {
  code: "HAMUR_W3014",
  message: "Link to {path} matches no page or server route{rendered}",
} as const

export const HAMUR_E3015 = {
  code: "HAMUR_E3015",
  message: 'Link target "{scheme}:…" blocked by app.linkProtocols',
} as const

export const HAMUR_W3016 = {
  code: "HAMUR_W3016",
  message:
    "setPageLayout() after its route middleware ended changes nothing: the navigation has chosen its layout; await the call in the middleware",
} as const

export const HAMUR_W3017 = {
  code: "HAMUR_W3017",
  message: "createError received {option}; write {replacement}",
} as const

export const HAMUR_E3018 = {
  code: "HAMUR_E3018",
  message: "fail() status must be 400–499 (got {status})",
} as const

export const HAMUR_E3019 = {
  code: "HAMUR_E3019",
  message: "{name} needs the app context on the server",
} as const

export const HAMUR_E3020 = {
  code: "HAMUR_E3020",
  message: 'useCookie("{name}") is readonly',
} as const

export const HAMUR_E3021 = {
  code: "HAMUR_E3021",
  message: "signed cookies are written on the server only",
} as const

export const HAMUR_E3022 = {
  code: "HAMUR_E3022",
  message: "dev event {event} has {problem}",
} as const

export const HAMUR_E3023 = {
  code: "HAMUR_E3023",
  message: "statusText must not contain CR or LF",
} as const

export const HAMUR_E3024 = {
  code: "HAMUR_E3024",
  message: "form.for() key must not be empty",
} as const

export const HAMUR_E3025 = {
  code: "HAMUR_E3025",
  message: "$graphql: the {kind} {operation} cannot be sent with GET",
} as const

export const HAMUR_E3026 = {
  code: "HAMUR_E3026",
  message: "Invalid head attribute name {name}",
} as const

export const HAMUR_E3027 = {
  code: "HAMUR_E3027",
  message: "head.apply() needs a document: pass createHead({{ document }})",
} as const

export const HAMUR_E3028 = {
  code: "HAMUR_E3028",
  message: "{name}: time must be a number of milliseconds (got {value})",
} as const

export const HAMUR_E3029 = {
  code: "HAMUR_E3029",
  message: 'useHydration key "{key}" is already used',
} as const

export const HAMUR_E3030 = {
  code: "HAMUR_E3030",
  message: "Island {part} of {name} cannot be serialized",
} as const

export const HAMUR_E3031 = {
  code: "HAMUR_E3031",
  message: "Island {name} has on={value}; use {forms}",
} as const

export const HAMUR_E3032 = {
  code: "HAMUR_E3032",
  message: "Island {name}: media must be a media query string (got {value})",
} as const

export const HAMUR_E3033 = {
  code: "HAMUR_E3033",
  message: "Island {name}: persist must be a non-empty string (got {value})",
} as const

export const HAMUR_E3034 = {
  code: "HAMUR_E3034",
  message:
    'Island {name} on a fully hydrated page: use defineLazyHydrationComponent for a component that hydrates later, or set meta.hydrate: "islands"',
} as const

export const HAMUR_E3035 = {
  code: "HAMUR_E3035",
  message: "Island {name} is not in app/islands/; move it there",
} as const

export const HAMUR_E3036 = {
  code: "HAMUR_E3036",
  message:
    'Island {name} has children and on="only"; children need the island\'s server HTML, so give it another directive',
} as const

export const HAMUR_E3037 = {
  code: "HAMUR_E3037",
  message: "Island persist id {id} is used twice",
} as const

export const HAMUR_E3038 = {
  code: "HAMUR_E3038",
  message: "Island {name} is a {library} island, but experimental.islandLibraries does not list {library}",
} as const

export const HAMUR_E3039 = {
  code: "HAMUR_E3039",
  message: 'serialization of route "{name}" must be "always", "never" or "auto", got {value}',
} as const

export const HAMUR_E3040 = {
  code: "HAMUR_E3040",
  message: 'No route named "{name}"',
} as const

export const HAMUR_E3041 = {
  code: "HAMUR_E3041",
  message: "{name} is not a middleware function",
} as const

export const HAMUR_E3042 = {
  code: "HAMUR_E3042",
  message: "The history state cannot be kept ({reason})",
} as const

export const HAMUR_E3043 = {
  code: "HAMUR_E3043",
  message: '{name} must be {forms}, not "false" (got {value})',
} as const

export const HAMUR_E3044 = {
  code: "HAMUR_E3044",
  message: "usePoll() needs at least {minimum} ms (got {value})",
} as const

export const HAMUR_E3045 = {
  code: "HAMUR_E3045",
  message: "{file}: match must return a boolean (got {type})",
} as const

export const HAMUR_E3046 = {
  code: "HAMUR_E3046",
  message: 'Unknown param matcher "{name}" for the param "{param}": #hamur/params did not register it',
} as const

export const HAMUR_E3047 = {
  code: "HAMUR_E3047",
  message: 'payload type "{name}" is already registered',
} as const

export const HAMUR_E3048 = {
  code: "HAMUR_E3048",
  message: 'payload type "{name}" needs a function',
} as const

export const HAMUR_E3049 = {
  code: "HAMUR_E3049",
  message: 'The default export of app plugin "{name}" is not a plugin; wrap it in definePlugin()',
} as const

export const HAMUR_E3050 = {
  code: "HAMUR_E3050",
  message: 'Two app plugins are named "{name}": {first} and {second}',
} as const

export const HAMUR_E3051 = {
  code: "HAMUR_E3051",
  message: 'App plugin "{name}" depends on "{dependency}", which is not registered',
} as const

export const HAMUR_E3052 = {
  code: "HAMUR_E3052",
  message: "App plugins depend on each other: {cycle}",
} as const

export const HAMUR_E3053 = {
  code: "HAMUR_E3053",
  message: 'App plugin "{name}" provides "{key}", which the app context already has',
} as const

export const HAMUR_E3054 = {
  code: "HAMUR_E3054",
  message: "{name} runs in the browser only",
} as const

export const HAMUR_E3055 = {
  code: "HAMUR_E3055",
  message: "{name} function called {side}",
} as const

export const HAMUR_E3056 = {
  code: "HAMUR_E3056",
  message:
    'useResponseHeader("set-cookie").set(undefined) cannot remove cookies set earlier; use useCookie(name).set(undefined) to delete one',
} as const

export const HAMUR_E3057 = {
  code: "HAMUR_E3057",
  message: "Route context {name} is created twice",
} as const

export const HAMUR_E3058 = {
  code: "HAMUR_E3058",
  message: "No value for route context {name}",
} as const

export const HAMUR_E3059 = {
  code: "HAMUR_E3059",
  message: "navigate({{ query }}) needs a page on screen",
} as const

export const HAMUR_E3060 = {
  code: "HAMUR_E3060",
  message: "The {module} has no default export; export its component as default",
} as const

export const HAMUR_E3061 = {
  code: "HAMUR_E3061",
  message: "The page {name} has {part}, which is not {expected}",
} as const

export const HAMUR_E3062 = {
  code: "HAMUR_E3062",
  message: "The search schema of the page {name} must output an object",
} as const

export const HAMUR_E3063 = {
  code: "HAMUR_E3063",
  message: "meta.validate of {name} must be a function that returns a boolean or a HamurError (got {type})",
} as const

export const HAMUR_E3064 = {
  code: "HAMUR_E3064",
  message: "defineSearchCodec needs {{ parse(search), stringify(value) }}",
} as const

export const HAMUR_E3065 = {
  code: "HAMUR_E3065",
  message: "{name}.server takes no children; pass data as props",
} as const

export const HAMUR_E3066 = {
  code: "HAMUR_E3066",
  message: '{name}() needs a key when its first argument is not a handler: {name}("name", fn)',
} as const

export const HAMUR_E3067 = {
  code: "HAMUR_E3067",
  message: "Form posts through a POST handler in action={{fn}}, not {got}",
} as const

export const HAMUR_E3068 = {
  code: "HAMUR_E3068",
  message: "sendContext of {handler} is larger than {limit} bytes",
} as const

export const HAMUR_E3069 = {
  code: "HAMUR_E3069",
  message: "Unknown server island {name}",
} as const

export const HAMUR_E3070 = {
  code: "HAMUR_E3070",
  message: 'useState() needs a key: useState("name", init) or useState(defineState("name", init))',
} as const

export const HAMUR_E3071 = {
  code: "HAMUR_E3071",
  message: "Time: datetime {value} is not a valid date",
} as const

export const HAMUR_E3072 = {
  code: "HAMUR_E3072",
  message: "Time: relativeInterval {value} must be a positive number of milliseconds",
} as const

export const HAMUR_E3073 = {
  code: "HAMUR_E3073",
  message: "transitionName({name}) is not a CSS identifier",
} as const

export const HAMUR_E3074 = {
  code: "HAMUR_E3074",
  message: "{label}: inputSchema has no ~standard.jsonSchema",
} as const

export const HAMUR_E3075 = {
  code: "HAMUR_E3075",
  message:
    'Island {name} has no code in the server bundle, because every use of it the build read has on="only"; it was rendered {rendered}. Render it with on="only", or import it in the file that renders it with another directive',
} as const

export const HAMUR_E3076 = {
  code: "HAMUR_E3076",
  message: "$fetch {method} {url}: {size} is over maxBytes ({limit} bytes)",
} as const

export const HAMUR_E3077 = {
  code: "HAMUR_E3077",
  message: "IslandContext.app is not given to {library} islands: @hamur/adapter-{library} sets islandApp: false",
} as const

export const DIAGNOSTICS = {
  HAMUR_W3001: {
    title: "A page's transition meta is not a value Hamur reads",
    message: HAMUR_W3001,
    cause:
      'A page\'s `meta.pageTransition` or `meta.layoutTransition` is not `false` or `{ name, … }`, or `meta.viewTransition` is not `true`, `false`, `"always"` or `{ enabled, types? }`. It is ignored.',
    fix: "Write a value of one of those forms.",
  },
  HAMUR_W3002: {
    title: "A page or layout transition finds no element to animate",
    message: HAMUR_W3002,
    cause: "A page or layout transition ran and the update added or removed no element to animate.",
    fix: "Make the transition's element change, or turn the transition off.",
  },
  HAMUR_W3003: {
    title: "A link target's scheme is not in app.linkProtocols",
    message: HAMUR_W3003,
    cause: "A `Link`, or `navigateTo`, got a target whose scheme is not in `app.linkProtocols`. The target is blocked.",
    fix: "Add the scheme to `app.linkProtocols`, or use another target.",
  },
  HAMUR_W3004: {
    title: "RouteAnnouncer is rendered more than once",
    message: HAMUR_W3004,
    cause: "`RouteAnnouncer` is rendered more than once on a page. Only the first announces.",
    fix: "Render it once, in the app's root.",
  },
  HAMUR_W3005: {
    title: "A structured head entry lacks its root",
    message: HAMUR_W3005,
    cause:
      "A structured head entry has a part without its root, for example a `meta` name without the entry it belongs to. The part is ignored.",
    fix: "Add the root to the same head entry.",
  },
  HAMUR_W3006: {
    title: "useHeadSafe drops part of an entry",
    message: HAMUR_W3006,
    cause:
      "`useHeadSafe` dropped part of an entry, because it holds only safe values. The message says which part and why.",
    fix: "Use `useHead` if the part is yours to trust.",
  },
  HAMUR_W3007: {
    title: "Async data is used inside and outside a never-hydrated component",
    message: HAMUR_W3007,
    cause:
      "A `useAsyncData` key is used in a component that never hydrates, and in one that does. The data stays in the payload.",
    fix: "Use another key in each.",
  },
  HAMUR_W3008: {
    title: "A payload type has no reviver",
    message: HAMUR_W3008,
    cause: "A payload value has a type name for which no reviver is registered. The value stays plain data.",
    fix: "Register a reviver for the type.",
  },
  HAMUR_W3009: {
    title: "A middleware name resolves through an alias",
    message: 'middleware "{name}" resolves to {aliased}',
    cause: "A middleware name resolves to another middleware through an alias.",
    fix: "Use the name of the middleware itself.",
    retired: true,
  },
  HAMUR_W3010: {
    title: "A Link receives a prop that was removed",
    message: HAMUR_W3010,
    cause:
      "A `Link` has `href`, `noPrefetch` or a string `prefetch`. Each has one name now (`to`, `prefetch={false}`, `prefetchOn`), so the prop is ignored.",
    fix: "Write `to` for `href`, `prefetch={false}` for `noPrefetch`, and `prefetch={false}` or `prefetchOn` for a `prefetch` string; `hamur migrate nuxt` rewrites a Nuxt app's `NuxtLink`.",
  },
  HAMUR_W3011: {
    title: "setPageLayout() runs during the server render",
    message: HAMUR_W3011,
    cause: "`setPageLayout()` ran during the server render, after the layout rendered. It changes nothing.",
    fix: "Call it in route middleware.",
  },
  HAMUR_W3012: {
    title: "disableScrollHandling() is called outside a navigation",
    message: HAMUR_W3012,
    cause: "`disableScrollHandling()` was called when no navigation was in progress.",
    fix: "Call it during a navigation.",
  },
  HAMUR_W3013: {
    title: "navigateTo() open is used on the server",
    message: HAMUR_W3013,
    cause: "`navigateTo()` was called with `open` on the server. It is ignored there.",
    fix: "Call it in the browser, or leave out `open`.",
  },
  HAMUR_W3014: {
    title: "A link matches no page or server route",
    message: HAMUR_W3014,
    cause: "A `Link` target matches no page and no server route.",
    fix: "Fix the path, or add the route.",
  },
  HAMUR_E3015: {
    title: "A navigation target's scheme is not in app.linkProtocols",
    message: HAMUR_E3015,
    cause:
      "A `Link`, `navigateTo` or redirect got a target with a scheme that `app.linkProtocols` does not list. Hamur throws a `HamurError` with status 400, so the error carries the code and the dev overlay links to this page.",
    fix: "Add the scheme to `app.linkProtocols`, or use an allowed target.",
  },
  HAMUR_W3016: {
    title: "setPageLayout() runs after its route middleware ended",
    message: HAMUR_W3016,
    cause:
      "`setPageLayout(name, ctx)` ran after the middleware run of `ctx` had ended, usually from a promise the middleware did not await. That navigation has already chosen its layout, so the call changes nothing.",
    fix: "Await the work that calls it inside the middleware, so the call happens while the middleware runs.",
  },
  HAMUR_W3017: {
    title: "createError() receives an option that was removed",
    message: HAMUR_W3017,
    cause:
      "`createError` has `statusCode` or `statusMessage`. They are the names of Nuxt's and h3's options; Hamur's are `status` and `statusText`, so the key is ignored and the error answers 500.",
    fix: "Write `status` for `statusCode` and `statusText` for `statusMessage`; `hamur migrate nuxt` rewrites them.",
  },
  HAMUR_E3018: {
    title: "fail() is given a status outside 400–499",
    message: HAMUR_E3018,
    cause: "`fail(status, data)` of an action got a status that is not an integer from 400 to 499.",
    fix: "Pass a client-error status, or throw `createError` for a server error.",
  },
  HAMUR_E3019: {
    title: "A function needs the app context on the server",
    message: HAMUR_E3019,
    cause:
      "`useCookie`, `setPageLayout` or `addRouteMiddleware` ran on the server where no app context is active, such as in a plugin setup or at module level.",
    fix: "Pass the app, `{ app }`, that the plugin or middleware receives, or call the function while a request renders.",
  },
  HAMUR_E3020: {
    title: "A readonly cookie is set",
    message: HAMUR_E3020,
    cause: "`set` was called on a `useCookie` ref made with `readonly: true`.",
    fix: "Remove `readonly`, or do not write the cookie.",
  },
  HAMUR_E3021: {
    title: "A signed cookie is set in the browser",
    message: HAMUR_E3021,
    cause: "A cookie with `signed: true` was set in the browser, which holds no signing secret.",
    fix: "Set the signed cookie in a handler or on the server render.",
  },
  HAMUR_E3022: {
    title: "A dev event has a name or data Hamur cannot send",
    message: HAMUR_E3022,
    cause:
      "`onDevEvent` or `sendDevEvent` got a name that is reserved or not `<module>:<event>`, or `sendDevEvent` got data that `JSON.stringify` cannot write.",
    fix: "Name the event `<module>:<event>` with a prefix of your own, and send JSON data.",
  },
  HAMUR_E3023: {
    title: "createError() is given a statusText with a line break",
    message: HAMUR_E3023,
    cause:
      "The `statusText` of `createError` holds a carriage return or a line feed, which cannot be written to a response line.",
    fix: "Write the text on one line, or put the detail in `message`.",
  },
  HAMUR_E3024: {
    title: "form.for() is given an empty key",
    message: HAMUR_E3024,
    cause: "`form.for(key)` got an empty string, so it cannot name the fields of the instance.",
    fix: "Pass a key that is not empty.",
  },
  HAMUR_E3025: {
    title: "A GraphQL mutation or subscription is sent with GET",
    message: HAMUR_E3025,
    cause: '`$graphql` got `method: "GET"` for a document that is not a query.',
    fix: "Send the operation with `POST`, which is the default.",
  },
  HAMUR_E3026: {
    title: "A head attribute has an invalid name",
    message: HAMUR_E3026,
    cause:
      "A head tag got an attribute whose name is not made of letters, digits and `-_:.`; in production the attribute is dropped.",
    fix: "Rename the attribute.",
  },
  HAMUR_E3027: {
    title: "head.apply() has no document",
    message: HAMUR_E3027,
    cause: "`head.apply()` ran on a head made without a `document`.",
    fix: "Pass `createHead({ document })`.",
  },
  HAMUR_E3028: {
    title: "A time option is not a number of milliseconds",
    message: HAMUR_E3028,
    cause:
      "The `time` of a hydration trigger, or of the `on` option of an `Island`, is not a finite number of zero or more.",
    fix: "Pass a number of milliseconds.",
  },
  HAMUR_E3029: {
    title: "A useHydration key is used twice",
    message: HAMUR_E3029,
    cause: "Two `useHydration` calls of one app use the same key, so their values would overwrite each other.",
    fix: "Give each call its own key.",
  },
  HAMUR_E3030: {
    title: "An island's props or options cannot be serialized",
    message: HAMUR_E3030,
    cause:
      "A prop of an `Island`, or the options of its `on` trigger, holds a value that the payload serializer cannot write, such as a function or a class instance.",
    fix: "Pass data the payload can hold, and keep functions inside the island's component.",
  },
  HAMUR_E3031: {
    title: "An island's on is not a directive Hamur has",
    message: HAMUR_E3031,
    cause:
      "The `on` of an `Island` is `never`, a name that no module added, or a value that is not one of the triggers.",
    fix: "Use `load`, `idle`, `visible`, `interaction`, `only`, `{ media }` or `{ time }`, or render the component without `Island`.",
  },
  HAMUR_E3032: {
    title: "An island's media is not a media query string",
    message: HAMUR_E3032,
    cause: "The `media` of the `on` option of an `Island` is not a string.",
    fix: "Pass a media query string, such as `(min-width: 800px)`.",
  },
  HAMUR_E3033: {
    title: "An island's persist options are not valid",
    message: HAMUR_E3033,
    cause: "An `Island` has `persistProps` without `persist`, or a `persist` that is not a non-empty string.",
    fix: "Give `persist` a non-empty string id, and use `persistProps` only with it.",
  },
  HAMUR_E3034: {
    title: "An island is rendered on a fully hydrated page",
    message: HAMUR_E3034,
    cause:
      "An `Island` is rendered on a page whose `meta.hydrate` is not `islands`, so the whole page hydrates and there is no island to ship.",
    fix: 'Set `meta.hydrate: "islands"` on the page, or use `defineLazyHydrationComponent` for a component that hydrates later.',
  },
  HAMUR_E3035: {
    title: "An island component is outside app/islands/",
    message: HAMUR_E3035,
    cause: "The component of an `Island` is not a file of `app/islands/`, so the build has no entry for it.",
    fix: "Move the component into `app/islands/`.",
  },
  HAMUR_E3036: {
    title: 'An island with children has on="only"',
    message: HAMUR_E3036,
    cause: 'An `Island` with children uses `on="only"`, which renders no server HTML for the children to stay in.',
    fix: "Use another trigger, or pass the content as props.",
  },
  HAMUR_E3037: {
    title: "Two islands of a page share a persist id",
    message: HAMUR_E3037,
    cause:
      "Two `Island`s of one page have the same `persist` id, so the browser cannot tell which one keeps its state.",
    fix: "Give each island its own `persist` id.",
  },
  HAMUR_E3038: {
    title: "An island's library is not in experimental.islandLibraries",
    message: HAMUR_E3038,
    cause:
      "An `Island` is a component of a UI library other than the page's, and `experimental.islandLibraries` does not name that library.",
    fix: "Add the library to `experimental.islandLibraries`.",
  },
  HAMUR_E3039: {
    title: "A page's serialization export is not a mode",
    message: HAMUR_E3039,
    cause: "A page module exports `serialization` with a value other than `always`, `never` or `auto`.",
    fix: "Export one of the three modes, or remove the export.",
  },
  HAMUR_E3040: {
    title: "A navigation names a route that does not exist",
    message: HAMUR_E3040,
    cause: "A `{ name }` location, from `navigateTo`, `Link` or a router call, names a route that no page has.",
    fix: "Use the name of a page, as `hamur typegen` lists the routes.",
  },
  HAMUR_E3041: {
    title: "A route middleware is not a function",
    message: HAMUR_E3041,
    cause:
      "`addRouteMiddleware` got a value that is not a function, or a file of `app/middleware/` has no default export that is one.",
    fix: "Pass the function, or export it as the file's default.",
  },
  HAMUR_E3042: {
    title: "The history state cannot be kept",
    message: HAMUR_E3042,
    cause:
      "The state that a navigation writes to the history entry cannot be cloned, or is larger than the limit Hamur keeps.",
    fix: "Keep the state small and made of plain data, and store anything else outside the history.",
  },
  HAMUR_E3043: {
    title: "A viewTransition option is not a boolean or { types }",
    message: HAMUR_E3043,
    cause:
      "The `viewTransition` of `navigate` or `Link` is not a boolean, or its `types` are not non-empty strings without whitespace.",
    fix: 'Pass `true`, `false`, or `{ types: ["name"] }`.',
  },
  HAMUR_E3044: {
    title: "usePoll() is given an interval it cannot run",
    message: HAMUR_E3044,
    cause: "The interval of `usePoll` is not a number of at least 1000 milliseconds.",
    fix: "Pass 1000 or more.",
  },
  HAMUR_E3045: {
    title: "A param matcher does not return a boolean",
    message: HAMUR_E3045,
    cause: "The `match` function of a file in `app/params/` returned something other than `true` or `false`.",
    fix: "Return a boolean.",
  },
  HAMUR_E3046: {
    title: "A param names a matcher that is not registered",
    message: HAMUR_E3046,
    cause: "A route param uses `<name>` as a matcher, and no file `app/params/<name>.ts` registered it.",
    fix: "Add the matcher file, or fix the name in the page's path.",
  },
  HAMUR_E3047: {
    title: "A payload type name is already registered",
    message: HAMUR_E3047,
    cause:
      "`definePayloadReducer` or `definePayloadReviver` got a name that the app, or Hamur's own types, already use.",
    fix: "Choose another name.",
  },
  HAMUR_E3048: {
    title: "A payload type is registered without a function",
    message: HAMUR_E3048,
    cause:
      "`definePayloadReducer` or `definePayloadReviver` got something other than a function as its second argument.",
    fix: "Pass the function.",
  },
  HAMUR_E3049: {
    title: "An app plugin does not export a plugin",
    message: HAMUR_E3049,
    cause:
      "A file of `app/plugins/` has a default export that is neither a function nor an object made with `definePlugin`.",
    fix: "Wrap the plugin in `definePlugin`, or export a function.",
  },
  HAMUR_E3050: {
    title: "Two app plugins have one name",
    message: HAMUR_E3050,
    cause: "Two plugins register under one name, so `dependsOn` and `provide` cannot tell them apart.",
    fix: "Rename one of them.",
  },
  HAMUR_E3051: {
    title: "An app plugin depends on a plugin that is not registered",
    message: HAMUR_E3051,
    cause: "The `dependsOn` of a plugin names a plugin that no file of `app/plugins/` and no module adds.",
    fix: "Add the plugin, or remove the name from `dependsOn`.",
  },
  HAMUR_E3052: {
    title: "App plugins depend on each other",
    message: HAMUR_E3052,
    cause: "The `dependsOn` lists of several plugins form a loop, so none of them can run first.",
    fix: "Break the loop by removing a `dependsOn` entry.",
  },
  HAMUR_E3053: {
    title: "An app plugin provides a key the app context already has",
    message: HAMUR_E3053,
    cause: "The `provide` of a plugin names a key that Hamur or another plugin already put on the app context.",
    fix: "Provide under another key.",
  },
  HAMUR_E3054: {
    title: "A function that runs in the browser only is called on the server",
    message: HAMUR_E3054,
    cause:
      "`reloadApp` or `connectWebSocket` ran during the server render or in a runtime without `location` or `WebSocket`.",
    fix: "Call it from an event handler or an effect that runs in the browser.",
  },
  HAMUR_E3055: {
    title: "A serverOnly or clientOnly function is called on the other side",
    message: HAMUR_E3055,
    cause: "A function wrapped in `serverOnly` ran in the browser, or one wrapped in `clientOnly` ran on the server.",
    fix: "Call it only on its own side, behind `import.meta.server` or an effect.",
  },
  HAMUR_E3056: {
    title: "A set-cookie response header is removed",
    message: HAMUR_E3056,
    cause:
      '`useResponseHeader("set-cookie").set(undefined)` was called; a cookie set earlier cannot be taken back by clearing the header.',
    fix: "Delete a cookie with `useCookie(name).set(undefined)`.",
  },
  HAMUR_E3057: {
    title: "A route context is created twice",
    message: HAMUR_E3057,
    cause: "Two files call `createRouteContext` with one name, so they would share one key.",
    fix: "Give each route context its own name.",
  },
  HAMUR_E3058: {
    title: "A route context has no value",
    message: HAMUR_E3058,
    cause: "A route context was read before a middleware or page set it, and it has no default.",
    fix: "Set it earlier in the chain, or give it a default.",
  },
  HAMUR_E3059: {
    title: "navigate({ query }) is called with no page on screen",
    message: HAMUR_E3059,
    cause: "`navigate` got a `query` function before any page was rendered, so there is no search to update.",
    fix: "Call it after the first page rendered, or pass the full target.",
  },
  HAMUR_E3060: {
    title: "A page, layout, template or not-found module has no default export",
    message: HAMUR_E3060,
    cause:
      "A file of `app/pages/`, `app/layouts/`, `app/templates/` or the not-found component loaded without a default export.",
    fix: "Export the component as the file's default.",
  },
  HAMUR_E3061: {
    title: "A page's params or search export is not a Standard Schema",
    message: HAMUR_E3061,
    cause:
      "`meta.params` of a page is not an object of schemas, or one of its entries, or the `search` export, has no `~standard.validate` function.",
    fix: "Pass a schema from a library that implements Standard Schema, such as Valibot, Zod or ArkType.",
  },
  HAMUR_E3062: {
    title: "A page's search schema does not output an object",
    message: HAMUR_E3062,
    cause: "The schema in the `search` export of a page returned a value that is not an object.",
    fix: "Make the schema output an object of the query's fields.",
  },
  HAMUR_E3063: {
    title: "A page's meta.validate is not a function or returns the wrong type",
    message: HAMUR_E3063,
    cause:
      "`meta.validate` of a page is not a function, or it returned something other than a boolean or a `HamurError`.",
    fix: "Make it a function that returns `true`, `false` or an error from `createError`.",
  },
  HAMUR_E3064: {
    title: "defineSearchCodec is given something that is not a codec",
    message: HAMUR_E3064,
    cause: "The object passed to `defineSearchCodec` lacks a `parse` or a `stringify` function.",
    fix: "Pass `{ parse, stringify }`.",
  },
  HAMUR_E3065: {
    title: "A server component is given children",
    message: HAMUR_E3065,
    cause: "A `.server` component was rendered with children or a default slot, which cannot reach the server.",
    fix: "Pass the data as props.",
  },
  HAMUR_E3066: {
    title: "A function that takes a handler or a key is given neither",
    message: HAMUR_E3066,
    cause:
      "`useAsyncData` or `useLazyAsyncData` got a getter or function as its first argument without a key before it.",
    fix: 'Pass a key first, as `useAsyncData("name", fn)`, or pass a handler.',
  },
  HAMUR_E3067: {
    title: "A Form action is not a POST handler",
    message: HAMUR_E3067,
    cause: "`Form` got the handler of a GET function as `action`, or got a `method` other than GET without a handler.",
    fix: "Pass a handler with a POST method, or use a plain `<form>` for another URL.",
  },
  HAMUR_E3068: {
    title: "A sendContext is larger than the limit",
    message: HAMUR_E3068,
    cause: "The `sendContext` of a server function call is more than the header Hamur sends can hold.",
    fix: "Send less, or pass the data as the call's input.",
  },
  HAMUR_E3069: {
    title: "A server island is rendered that the page does not list",
    message: HAMUR_E3069,
    cause: "A server island was asked for by a name that is not one of the server islands the page was built with.",
    fix: "Use the name of a server island the page lists.",
  },
  HAMUR_E3070: {
    title: "useState() is called without a key",
    message: HAMUR_E3070,
    cause: "`useState` got no string key and no key made with `defineState`.",
    fix: "Pass a key.",
  },
  HAMUR_E3071: {
    title: "Time is given a date it cannot read",
    message: HAMUR_E3071,
    cause: "The `datetime` of `Time` is not a date, a number of milliseconds or a string that `Date` parses.",
    fix: "Pass a `Date`, a number or an ISO 8601 string.",
  },
  HAMUR_E3072: {
    title: "Time is given a relativeInterval it cannot use",
    message: HAMUR_E3072,
    cause: "The `relativeInterval` of `Time` is not a finite number above zero.",
    fix: "Pass a number of milliseconds above zero.",
  },
  HAMUR_E3073: {
    title: "transitionName() is given something that is not a CSS identifier",
    message: HAMUR_E3073,
    cause: "The name has a character a CSS `<custom-ident>` cannot hold, or is a reserved keyword such as `none`.",
    fix: "Use letters, digits, `-` and `_`, starting with a letter or `_`.",
  },
  HAMUR_E3074: {
    title: "A WebMCP tool's inputSchema has no JSON Schema",
    message: HAMUR_E3074,
    cause:
      "The `inputSchema` of `defineTool` is a Standard Schema without `~standard.jsonSchema`, so Hamur cannot tell the browser the tool's input.",
    fix: "Use a schema library that implements Standard JSON Schema, or write the JSON Schema by hand.",
  },
  HAMUR_E3075: {
    title: 'An island the server bundle holds only for on="only" is rendered otherwise',
    message: HAMUR_E3075,
    cause:
      'Every use of the island in the files that import it has the literal `on="only"`, so the server bundle holds its key and library, not its code. A value that reached `Island` another way, such as a wrapper that renders the component it is given, asked the server to render it.',
    fix: 'Render the island with `on="only"`, or import it in the file that renders it with another directive, so the build keeps its code.',
  },
  HAMUR_E3076: {
    title: "A $fetch response is over maxBytes",
    message: HAMUR_E3076,
    cause:
      "The call sets `maxBytes`, and its response declares a `Content-Length` above it or sent more bytes than it while the body was read. Hamur stopped reading and cancelled the body.",
    fix: "Raise `maxBytes`, or ask for less: a `query` that pages or filters, or a `Range` header the server honours.",
  },
  HAMUR_E3077: {
    title: "An island entry reads IslandContext.app although its adapter sets islandApp: false",
    message: HAMUR_E3077,
    cause:
      "The adapter sets `islandApp: false`, so its islands start without the islands' app, and its island entry read `ctx.app` in `hydrateIsland` or `mountIsland`.",
    fix: "Leave `islandApp` unset in the adapter when its island entry reads the app, or stop reading `ctx.app` there.",
  },
} as const satisfies Record<string, DiagnosticRow>
