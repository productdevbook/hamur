# Hamur for coding agents

This page is the long instructions for an agent that writes a Hamur app. It ships inside the `hamur` package as `node_modules/hamur/docs/agents/hamur.md`, with one Markdown file for every other docs page, so an agent reads the docs of the installed version and not the web.

## Read the installed docs first

`node_modules/hamur/docs/` holds one file per docs page: `docs/<path>.md` is the page `/<path>` (`docs/getting-started.md`, `docs/routing.md`, `docs/api-reference/adapters.md`; `docs/index.md` is the home page). The files are the same Markdown as the `.md` copy of each page on the web, with the code samples in place. Search the folder for a name before you use it, and read the page of the topic before you write.

The same pages are online as `/llms.txt` and `/llms-full.txt`. They follow the latest release, so for an app on an older version the installed files are the ones that apply.

The package also holds a skill, `node_modules/hamur/skills/hamur/SKILL.md`, which points here. Hamur writes nothing into `.claude/` or any other agent folder; link the folder `node_modules/hamur/skills/hamur` into the place your agent loads skills from, once.

While `hamur dev` runs, `.hamur/dev.lock` names the URL of the dev MCP endpoint. Call `get_errors` after an edit, and `get_routes` or `get_page` before you guess a route.

## File layout

| Path                                                | What it is                                                               |
| --------------------------------------------------- | ------------------------------------------------------------------------ |
| `app/pages/`                                        | Pages. A file is a route.                                                |
| `app/layouts/`                                      | Layouts. `default` wraps every page.                                     |
| `app/components/`, `app/composables/`, `app/utils/` | Your code, imported by path.                                             |
| `server/index.ts`                                   | The door of the server: the handlers pages call are its named exports.   |
| `server/`                                           | Handler definitions and helpers.                                         |
| `shared/`                                           | Code for both sides, imported as `#shared/…` (`package.json` `imports`). |
| `public/`                                           | Static files, served as they are.                                        |
| `hamur.config.ts`                                   | The config.                                                              |

`.hamur/` and `.output/` are generated. Never edit them. See [Directory structure](/directory-structure).

## A page's data

A page that needs data names it in `export const reads`, one `read(handler, input)` for each value, and shows it with `useData(reads)`. `param("slug")` and `searchParam("page")` stand for a param and a query key of the URL. A layout and a slot page take `reads` too. Data in a file of its own beside the page is an error ([HAMUR_E1507](/errors/HAMUR_E1507)). `app/` holds no server code at all; anything that reads a database, a secret or a file is a handler in `server/`.

@include samples/page-reads.ts

## One form for each job

| The job                       | Use                                                                  |
| ----------------------------- | -------------------------------------------------------------------- |
| Code that runs on the server  | `defineHandler` from `hamur/server`, exported from `server/index.ts` |
| Data a page shows             | `export const reads` and `useData(reads)`                            |
| Data only one component shows | `useAsyncData(handler, input)`                                       |
| The answer of another service | `useFetch(url)`                                                      |
| A form                        | `Form action={handler}`                                              |

A handler is a typed function. A page imports it from `#server` and calls it; on the server this is a function call, in the browser a request.

@include samples/api.ts

@include samples/forms/app/pages/contact.tsx

See [Data](/data), [Handlers](/handlers) and [Forms and login](/forms-and-login).

## Use a first-party module before you add a package

Hamur has first-party modules (`@hamur/<name>`) for the jobs below. When the app needs one of them, use the module: it is written for the adapters and presets Hamur supports, the app's config types its options, and its page and its errors are in these docs. A package for the same job leaves the app with two ways to do one thing.

| When the app needs                                                                        | Use                    | Page                            |
| ----------------------------------------------------------------------------------------- | ---------------------- | ------------------------------- |
| Alpine.js in an `html` app                                                                | `@hamur/alpine`        | [Alpine.js](/alpine)            |
| to sign people in: a session, passwords, OAuth, passkeys, email links, two-factor, guards | `@hamur/auth`          | [Auth](/auth)                   |
| to store and serve files: a disk, an S3 or R2 bucket, uploads, signed URLs                | `@hamur/blob`          | [Blob](/blob)                   |
| pages, posts and media that people edit in an admin while the site runs                   | `@hamur/cms`           | [CMS](/cms)                     |
| Markdown, YAML, JSON, TOML or CSV files as collections to query: a blog, docs             | `@hamur/content`       | [Content](/content)             |
| Sass, Less, Stylus or PostCSS                                                             | `@hamur/css`           | [Styling](/styling)             |
| a SQL database: queries, migrations, Postgres, MySQL, SQLite or D1                        | `@hamur/db`            | [Database](/database)           |
| a panel of routes, data, state and logs while you develop                                 | `@hamur/devtools`      | [Devtools](/devtools)           |
| web fonts that load from your own origin                                                  | `@hamur/fonts`         | [Fonts](/fonts)                 |
| translated messages and routes for each locale                                            | `@hamur/i18n`          | [Internationalization](/i18n)   |
| icons by name                                                                             | `@hamur/icon`          | [Icons](/icons)                 |
| responsive images: sizes, formats, placeholders                                           | `@hamur/image`         | [Images](/image)                |
| to send mail: SMTP, Resend, Postmark, SendGrid or Mailgun                                 | `@hamur/mail`          | [Mail](/mail)                   |
| to tell a person by mail, webhook, an inbox or the page they have open                    | `@hamur/notifications` | [Notifications](/notifications) |
| the image a link preview shows                                                            | `@hamur/og-image`      | [OG images](/og-image)          |
| to sell subscriptions and products with Polar, and let in who paid                        | `@hamur/polar`         | [Payments](/polar)              |
| an installable app, offline pages, a service worker or web push                           | `@hamur/pwa`           | [PWA and service workers](/pwa) |
| analytics, tag managers, maps, chat or embeds                                             | `@hamur/scripts`       | [Scripts](/scripts)             |
| a sitemap, `robots.txt`, structured data or search tags                                   | `@hamur/seo`           | [SEO](/seo)                     |
| Tailwind CSS 4                                                                            | `@hamur/tailwind`      | [Styling](/styling)             |
| to test components                                                                        | `@hamur/test-utils`    | [Testing](/testing)             |
| a Vite plugin in the build                                                                | `@hamur/vite-compat`   | [Vite plugins](/vite-plugins)   |

Add one with `bunx hamur module add <name>`: it installs the package and adds the call to `use` in `hamur.config.ts` (`test-utils` and `vite-compat` are installed only, and the command says how to use them). Read its page before you write code: it lists the options, the variables the app declares in `app/env.ts` and the errors.

- **Prefer the module.** When a row fits the job, use the module and add no package for it.
- **A package is fine when no row fits.** Add a third-party package for a job that is in no row, and for a job that is in a row when the page says the module does not do it. Say in your answer which package you added and why no module does the job.
- **A database library stays.** `@hamur/db` has no query builder; a library such as Drizzle runs on its connection (the page shows it).

A package the app has already may be one that a module replaces. `bunx hamur module replaces` lists them with the module and its page. Do not swap one while you do something else: tell the user, and the skill `improve` of the [plugin](/ai-and-editors#the-plugin-for-claude-code-and-codex) does it after a yes.

## Import every name

There are no auto-imports. A file imports each name it uses, from `hamur/app`, `hamur/server`, `@hamur/adapter-<library>`, a module's package or a relative path. `defineConfig` comes from `hamur`. An agent that writes a name it did not import writes a bug.

## The adapter API

The adapter of the app's library (`@hamur/adapter-react`, `-preact`, `-vue`, `-solid`, `-svelte`, `-html` or `-angular`) exports the same names in every library, listed here and described on [`@hamur/adapter-<library>`](/api-reference/adapters).

- Components: `Link`, `LinkProps`, `LinkSlot`, `MarkdownRenderer` and `MarkdownRendererProps` (from `@hamur/adapter-<library>/markdown`; it finds `app/components/content/<PascalName>.<ext>` by name, so pass no list), `Form`, `FormProps`, `Outlet`, `ClientOnly`, `ClientFallback`, `ClientFallbackProps`, `DevOnly`, `useHydrated`, `onPrehydrate`, `useId`, `defineLazyHydrationComponent`, `Island`, `IslandProps`, `defineIsland`, `island`, `HtmlIsland`, `IslandOptions`, `ServerIsland`, `ServerIslandProps`, `serverIsland`, `ServerIslandOptions`, `Await`, `AwaitProps`, `AwaitOptions`, `useDeferred`, `Deferred`, `Time`, `TimeProps`, `transitionName`, `LoadingIndicator`, `LoadingIndicatorProps`, `useLoadingIndicator`, `useAppUpdate`, `RouteAnnouncer`, `useRouteAnnouncer`, `Announcer`, `useAnnouncer`, `RouteAnnouncerProps`, `ErrorBoundary`, `ErrorBoundaryProps`, `DefaultErrorPage`, `rerunOnHydrate`, `HtmlProps`, `HtmlChildren`.
- Route and navigation: `useRoute`, `useResolvedPath`, `useRouter`, `useNavigation`, `useLinkStatus`, `defineLink`, `useLink`, `LinkDefaults`, `UseLinkOptions`, `Navigate`, `NavigateProps`, `onBeforeNavigate`, `onNavigate`, `onAfterNavigate`, `onPageActivated`, `onPageDeactivated`, `disableScrollHandling`, `onBeforeRouteLeave`, `onBeforeRouteUpdate`, `useBlocker`, `usePreventNavigate`, `Blocker`, `BlockerArgs`, `UseBlockerOptions`, `useSnapshot`, `SnapshotOptions`, `usePoll`, `useOnline`, `useSyncedState`, `useSearch`, `useOptimistic`, `useAction`, `UseActionResult`, `useFormStatus`, `useForm`, `useData`, `useMatches`, `MatchedRoute`, `useOutletContext`, `useLayoutSegment`, `useLayoutSegments`, `useLayout`, `setPageLayout`, `useMarkdownPage`, `addRouteMiddleware`.
- Errors: `useError`, `clearError`, `notFound`, `forbidden`, `unauthorized`, `permanentRedirect`, `showError`, `navigateTo`, `NavigateToOptions`.
- App: `useApp`, `useRuntimeHook`, `useReportWebVitals`, `onAppReady`, `useRuntimeConfig`, `useSiteConfig`, `AngularSetup` (Angular's `app.adapter`).
- Head: `useHead`, `useSeoMeta`, `useHeadSafe`, `HeadTitle`, `HeadMeta`, `HeadLink`, `HeadScript`, `HeadStyle`, `HtmlAttrs`, `BodyAttrs`, `useServerHead`, `useServerSeoMeta`.
- State and cookies: `useState`, `useCookie`, `refreshCookie`, `UseCookieWatchOptions`.
- Request: `useRequestEvent`, `useRequestHeaders`, `useRequestHeader`, `useRequestURL`, `useRequestFetch`, `usePreviewMode`, `setResponseStatus`, `useResponseHeader`, `HttpStatusCode`, `HttpHeader`, `clearState`, `callOnce`.
- Data in components: `useAsyncDataEntry`, `useNuxtData`, `useAsyncData`, `useFetch`, `UseAsyncDataOptions`, `UseAsyncDataResult`, `UseFetchOptions`, `PickFrom`, `createUseFetch`, `createUseAsyncData`, `useLazyFetch`, `useLazyAsyncData`.
- Declared reads, which run on the server for a document and in the browser after a navigation: `read`, `param`, `searchParam`, `Read`, `Reads`, `ReadSource`, `ReadInput`, `ReadContext`, `DataOf`.
- Shared types: `Navigation`, `NavigationType`, `BeforeNavigateHook`, `NavigateHook`, `AfterNavigateHook`, `RouteValue`, `RouterApi`, `NavigateOptions`, `NavigationState`, `GetCachedData`, `GetCachedDataCause`, `AsyncDataHandler`, `FetchRequest`, `ErrorBoundaryFallbackProps`.

In Angular the `use…` names are `inject…` functions that return signals, called in an injection context: `injectRoute`, `injectRouter`, `injectNavigation`, `injectLink`, `injectLinkStatus`, `injectResolvedPath`, `injectOutletContext`, `injectLayout`, `injectLayoutSegment`, `injectLayoutSegments`, `injectMarkdownPage`, `injectSearch`, `injectBlocker`, `injectPreventNavigate`, `injectMatches`, `injectRouteData`, `injectData`, `injectAsyncData`, `injectFetch`, `injectLazyAsyncData`, `injectLazyFetch`, `injectNuxtData`, `injectState`, `injectCookie`, `injectHead`, `injectSeoMeta`, `injectHeadSafe`, `injectServerHead`, `injectServerSeoMeta`, `injectApp`, `injectRuntimeConfig`, `injectSiteConfig`, `injectRuntimeHook`, `injectReportWebVitals`, `injectPreviewMode`, `injectOnline`, `injectAppUpdate`, `injectRequestEvent`, `injectRequestHeaders`, `injectRequestHeader`, `injectRequestURL`, `injectRequestFetch`, `injectResponseHeader`, `injectError`, `injectForm`, `injectAction`, `injectOptimistic`, `injectFormStatus`, `injectPoll`, `injectSyncedState` and `injectSnapshot`; async data is an `AsyncDataResource`, Angular's `Resource` with `refresh()` and `clear()`, and its options are `InjectAsyncDataOptions` and `InjectFetchOptions`; `injectAction` returns an `InjectActionResult` and `injectForm` an `InjectFormResult` (its `for(key)` an `InjectFormInstance`). `Form` is the directive `form[hamurForm]`, and with `FormsModule` imported a Hamur form carries `ngNoForm`. `Link` is the directive `a[hamurLink]`, `Outlet` the component `hamur-outlet` and `Navigate` the component `hamur-navigate`; `Island` the component `hamur-island` (inputs `component`, `props`, `on`, `fallback`, `persist`, `persistProps`; each island is an application of its own) and `ServerIsland` the component `hamur-server-island` (`name`, `props`, `fallback`, a `TemplateRef`); `DevOnly` is the structural directive `[hamurDevOnly]`, `Time` the directive `time[hamurTime]`, `LoadingIndicator`, `RouteAnnouncer`, `Announcer` and `MarkdownRenderer` the components `hamur-loading-indicator`, `hamur-route-announcer`, `hamur-announcer` and `hamur-markdown`, with `injectLoadingIndicator` (its option type `LoadingIndicatorOptions`), `injectRouteAnnouncer` (its `politeness` is a `RouteAnnouncerPoliteness`), `injectAnnouncer` (its option `AnnouncerPoliteness`), `injectDeferred`, `injectHydrated` and `injectId`; there is no `ClientOnly`, `Await` or `defineLazyHydrationComponent`: `@defer (on immediate)`, `injectDeferred` with `@if` and `@defer (hydrate on …)` do their work; `onPageActivated`, `onPageDeactivated` and `onPrehydrate` keep their names, and `transitionName(name)` is the `[style]` object; `onBeforeNavigate`, `onNavigate`, `onAfterNavigate`, `onBeforeRouteLeave` and `onBeforeRouteUpdate` keep their names and end with the component.

A library may not export a name; the table of each section of the reference shows which do (`—`). Check it before you use a name in a library you have not used.

## Modules have no runtime dependency

A Hamur module keeps `dependencies` empty in its `package.json`. A library it needs is a `peerDependencies` entry, and what Bun or the Web platform lacks is written in the module. Do not add a runtime dependency to a module to save a few lines; the build warns `<name> has dependencies; first-party modules keep it empty`. See [Modules](/modules).

## When Hamur is wrong

When Hamur does not do what its docs say, report it. The report is public and the user's project is not: show the bug in a new, minimal app and put no code, name, path or data of the project in the text. Show the user the exact text and wait for a yes. The skill `report` of the [plugin](/ai-and-editors#the-plugin-for-claude-code-and-codex) has the steps; without it, the tool `format_bug_report` of the [docs MCP server](/ai-and-editors#the-docs-mcp-server) returns the text and a link to the filled-in form.
