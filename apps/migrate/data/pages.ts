import type { FrameworkId } from "./frameworks.ts"

/** What a name of the framework becomes; without `to` Hamur has no equivalent today. `code` marks are backticks. */
export interface Mapping {
  from: string
  to?: string
  note?: string
}

export interface FrameworkPage {
  lead: string
  /** A few rows of its guide, or the ones the skill starts from where there is no guide. */
  becomes: Mapping[]
  /** What the codemod does, and what it leaves to the agent. */
  codemod?: { does: string[]; leaves: string[] }
  /** The order of the move where no codemod starts it. */
  order?: string[]
  /** What goes wrong most. */
  wrong: { title: string; text: string }[]
}

const row = (from: string, to?: string, note?: string): Mapping => ({ from, to, note })
const trap = (title: string, text: string) => ({ title, text })

const SECRETS = trap(
  "Secrets in the browser",
  "Files in app/ and shared/ run in the browser too. Never import a value from server/ there: write a handler.",
)
const TOO_MUCH = trap(
  "Too much data",
  "What a handler returns goes to the browser. Return the fields the page shows, not the row.",
)
const OPEN_HANDLER = trap(
  "A page guard that guards no data",
  "A handler answers anyone who calls it. The check for the user goes into the handler too, not only in front of the page.",
)
const COPIED_TYPES = trap("Copied types", "Do not write types for what a handler returns. They are inferred.")
const ENVIRONMENT = trap(
  "Environment variables",
  "They keep their value but may change their name. The host needs the new names before the first deploy.",
)
const BUN_PACKAGE = trap(
  "A package that acts differently on Bun",
  "Stripe’s `constructEvent` throws there. Use `constructEventAsync` and test a real webhook.",
)
const DATABASE = trap(
  "Server code outside server/",
  "A database module that stays in lib/ has no guard against the browser. Move it to server/, or import `hamur/server-only` at its top.",
)

const LAST_PARTS = "Tests, CI and deploy files"
const allPages = (each: string) =>
  `All pages in one part, ${each}: links are typed, so a link to a page that is not there yet fails the typecheck`

/** The rows the skill gives for a framework without a guide. */
const BY_THE_SKILL = {
  route: (from: string) => row(from, "a page in app/pages/", "One file for each route."),
  endpoint: (from: string) =>
    row(from, "a handler with a route", "`defineHandler` in server/. The URL and the method stay the same."),
  data: (from: string) =>
    row(from, "a GET handler", "The page names it in `reads`, or calls it. It runs only on the server."),
}
const NO_GUIDE_ORDER = [
  "The list: every route, every endpoint and all the data the server puts into a page",
  "The config and the environment variables",
]

export const FRAMEWORK_PAGES: Record<Exclude<FrameworkId, "other">, FrameworkPage> = {
  astro: {
    lead: "You pick one UI library for the app, and the rest stay as islands. Every .astro file becomes a component of it.",
    becomes: [
      row("src/pages/blog/[slug].astro", "app/pages/blog/[slug].tsx", "The same `[param]` syntax, in your UI library."),
      row(
        "the --- fence of a page",
        "reads + a GET handler",
        "Server code lives in server/. The page names it in `reads`.",
      ),
      row("client:load, client:idle", 'Island on="load", on="idle"', "The component is a file of app/islands/."),
      row("<slot />", "children", "In Vue the default slot, in Svelte the `children` snippet."),
      row("getStaticPaths()", "export const entries", "A list in the page, or a handler that returns it."),
      row("defineAction({ handler })", "defineHandler({ handler })", "A form posts to it, with or without JavaScript."),
      row("getCollection(name)", "queryCollection(name).all()", "From `@hamur/content/query`."),
      row("src/middleware.ts", "defineServer({ middleware })", "There is no `sequence`: the list is the sequence."),
      row(
        "src/pages/rss.xml.ts",
        "a handler with route, raw: true",
        "The codemod writes it, for an endpoint it can rewrite.",
      ),
      row(
        "class:list, define:vars",
        undefined,
        "Use the class syntax of your library, and a CSS variable set through `style`.",
      ),
    ],
    codemod: {
      does: [
        "Turns each exported method of an endpoint in src/pages/ into a handler of server/routes/",
        "Exports the handlers from server/index.ts",
        "Leaves the original file where it is",
      ],
      leaves: [
        "Every .astro file: pages, layouts and components",
        "Endpoints that use a name of `astro`: the report gives the reason",
        "Actions, middleware and content collections",
        "astro.config: the report names each key",
      ],
    },
    wrong: [
      trap(
        "Components in two libraries",
        "A Hamur app has one library, the one most components use. The others go to app/islands/<library>/ and run as islands.",
      ),
      trap(
        "A page that sends more JavaScript",
        'Astro hydrates only what asks for it. Hamur hydrates the whole page unless `app.hydrate` is `"islands"`. That setting is the nearest to Astro.',
      ),
      SECRETS,
      TOO_MUCH,
      OPEN_HANDLER,
      ENVIRONMENT,
    ],
  },
  express: {
    lead: "There is no guide and no codemod. Each endpoint becomes a handler, and the agent makes the list from your code.",
    becomes: [
      BY_THE_SKILL.endpoint("app.get('/users/:id', …)"),
      BY_THE_SKILL.route("a route that renders a page"),
      BY_THE_SKILL.data("what it passes to the page"),
      row(
        "app.use(…) for every request",
        "a request step in server/index.ts",
        "The `middleware` list of `defineServer` runs before every request.",
      ),
      row("a backend in another language", "stays", "It keeps running. Handlers call it."),
    ],
    order: [
      ...NO_GUIDE_ORDER,
      "One endpoint, with its answer compared to the old one",
      "The other endpoints, with the same URL and method for every service that calls them",
      "The pages, if the server renders any, then login and middleware",
      LAST_PARTS,
    ],
    wrong: [
      trap(
        "An address that changed",
        "Another service may call an endpoint. Its URL, its method and its status stay what they are.",
      ),
      TOO_MUCH,
      BUN_PACKAGE,
      OPEN_HANDLER,
      trap(
        "A value that is no longer escaped",
        "A page on the plain HTML adapter returns a string. What `<%= %>` escaped in a template, the page escapes itself.",
      ),
      ENVIRONMENT,
    ],
  },
  fresh: {
    lead: "You keep Preact and leave Deno. There is no codemod: the agent goes through the tables of the guide.",
    becomes: [
      row(
        "routes/posts/[id].tsx",
        "app/pages/posts/[id].tsx",
        "The component stays. The handler moves out of the file.",
      ),
      row(
        "GET(ctx) { return page(data) }",
        "reads + a GET handler",
        "The page reads what the handler returns with `useData(reads)`.",
      ),
      row("routes/api/**", "handlers with a route", "In server/, one for each method."),
      row("routes/_middleware.ts", "defineServer({ middleware })", "An entry with a `route` covers a folder."),
      row("islands/Counter.tsx", "app/islands/Counter.tsx", "Rendered through `Island`."),
      row("routes/_app.tsx", "app/app.tsx", "It renders `Outlet`. Hamur writes the document."),
      row("ctx.state", "event.context", "A middleware writes it, a handler reads it."),
      row('Deno.env.get("API_KEY")', "#hamur/env/private", "Typed, and never sent to the browser."),
      row("static/", "public/"),
      row("deno.json", "package.json, tsconfig.json", "npm packages and `bun install`."),
      row("createDefine, ctx.isPartial", undefined, "`defineHandler` and `defineMiddleware` are typed on their own."),
    ],
    order: [
      "The config, from fresh.config.ts and main.ts, and the environment variables",
      "The folders: components/, islands/, and static/ to public/",
      allPages("each route split into its page and its handler"),
      "Form handlers, API routes, login and _middleware.ts",
      LAST_PARTS,
    ],
    wrong: [
      trap(
        "Code that needs Deno",
        "There is no `Deno.*` API and no `jsr:` import. The app runs on Bun, Node, Workers or as static files.",
      ),
      trap(
        "A page that hydrates whole",
        'Fresh hydrates only its islands. To keep that, set `app.hydrate` to `"islands"` and render them through `Island`.',
      ),
      trap(
        "A function passed to an island",
        "The props of an island are serialized. A function prop fails the render.",
      ),
      OPEN_HANDLER,
      TOO_MUCH,
      ENVIRONMENT,
    ],
  },
  gatsby: {
    lead: "There is no guide and no codemod. You keep React, and the agent makes the list from your code.",
    becomes: [
      BY_THE_SKILL.route("a page"),
      BY_THE_SKILL.data("the data of a page"),
      BY_THE_SKILL.endpoint("an endpoint"),
      row("static/", "public/", "The files keep their URL."),
      row("React components", "the same components", "With `@hamur/adapter-react`."),
    ],
    order: [
      ...NO_GUIDE_ORDER,
      "The layout and the styles",
      allPages("each from its data to its screen"),
      "Forms and endpoints",
      LAST_PARTS,
    ],
    wrong: [
      SECRETS,
      TOO_MUCH,
      DATABASE,
      OPEN_HANDLER,
      trap(
        "Two meanings of public/",
        "In Gatsby it is build output, here it holds the sources. The built one moves out before static/ takes its name.",
      ),
      ENVIRONMENT,
    ],
  },
  "laravel-and-casl": {
    lead: "Not a whole app: only who may do what. Each rule becomes a policy in a file, and the server checks it on every call.",
    becomes: [
      row(
        "Gate::define('update-post', fn)",
        "an action + a permit",
        "In server/policies/. A rule is a condition, not PHP.",
      ),
      row("a policy class", "an entity type and a .cedar file", "No class and no registration: the folder is scanned."),
      row("$this->authorize('update', $post)", "the authorize key", "Of the handler. It runs on every way into it."),
      row("@can('update', $post)", "can from hamur/app", "It shows and hides. The server decides again."),
      row("viewAny with a query scope", "authorizedWhere", "One SQL condition, so paging and counts are right."),
      row("cannot('delete', 'Article')", "forbid", "Order never matters. A forbid always wins."),
      row("ability.can('update', article)", "can, authorize", "From `hamur/server`."),
      row("accessibleBy(ability)", "authorizedWhere", "For a source of `tableEntities`."),
      row("permittedFieldsOf", "redact", "Give each guarded field an action of its own."),
      row("Response::deny('message')", undefined, "A denial carries no reason. Read it with `explain`."),
    ],
    order: [
      "The actions and the models, in schema.cedarschema",
      "Each gate, policy method and `can` as a permit, each `cannot` as a forbid",
      "entities.ts: who is signed in, and a source for each model a rule reads",
      "The `authorize` key on each handler that was guarded",
      "Each `@can` and `ability.can` in a screen",
      "The policy tests, on `createAuthorizer`",
    ],
    wrong: [
      trap(
        "A rule that depended on its order",
        "In CASL a later rule wins. Here a forbid always does, so “cannot, then can again” becomes an `unless`.",
      ),
      trap(
        "An admin who is locked out",
        "A forbid beats the permit for admins too. Add an `unless` to a forbid that admins may pass.",
      ),
      trap("A button that only hides", "A hidden button is no protection. The check belongs to the handler."),
      trap(
        "A guest who gets a 401",
        "Without a signed-in user no policy runs. A handler that guests may call has no `authorize` key.",
      ),
      trap(
        "No word for everything",
        "There is no `manage` and no `all`. A policy without an action condition matches every action.",
      ),
      trap(
        "An attribute the schema does not have",
        "The schema is checked: a policy that reads a missing attribute fails the build.",
      ),
    ],
  },
  next: {
    lead: "App Router or Pages Router. The codemod moves the pages; layouts, data and mutations are the agent’s work.",
    becomes: [
      row("app/blog/[slug]/page.tsx", "app/pages/blog/[slug].tsx", "One file per route. The codemod moves it."),
      row(
        "async function Page()",
        "reads + a GET handler",
        "The data moves to a handler in server/. The page names it in `reads`.",
      ),
      row("getServerSideProps", "reads + a GET handler", "The codemod writes the handler."),
      row(
        '"use server"',
        "defineHandler",
        "A form posts to it with `<Form action={fn}>`. It works without JavaScript.",
      ),
      row("route.ts, pages/api", "a handler with route, raw: true", "One handler per method. It gets a `Request`."),
      row("middleware.ts", "defineServer({ middleware })", "The matcher becomes a check in the step."),
      row("redirects() in next.config", "routeRules", "In hamur.config.ts."),
      row("<Link href>", "<Link to>", "The codemod does it in every file."),
      row('"use client"', undefined, "Every component renders on the server and hydrates."),
      row("revalidateTag", "revalidateTag", "The next read waits for a new value. `revalidatePath` is there too."),
      row("after()", "after(event, fn)", "It runs once the answer is sent."),
    ],
    codemod: {
      does: [
        "Moves page, loading, error, not-found and template files to app/pages/",
        "Rewrites next/link, next/navigation and next/router imports",
        'Turns redirect("/x") into throw redirect("/x")',
        "Makes @/ imports relative",
        "Pages Router: getServerSideProps, pages/api and next/head too",
      ],
      leaves: [
        'Layouts, route.ts, "use server" and metadata',
        "The data of async components: a moved async page does not run yet",
        "Parallel and intercepting routes",
        "next.config: the report names each key",
      ],
    },
    wrong: [
      trap(
        "A moved page that does not run",
        "An async page still reads its data in the component. Move that data into a handler and name it in `reads`.",
      ),
      trap(
        "Files named *.client.tsx",
        "In Hamur such a file renders only in the browser and needs a default export. Rename them before the codemod, for example to Chart.browser.tsx.",
      ),
      trap(
        "Too much data",
        "A Server Component could read a whole row and show one field. What a handler returns goes to the browser, so it returns that field only.",
      ),
      trap(
        "A guard that no longer guards",
        "middleware.ts protected the page. A handler answers anyone who calls it, so the check for the user goes into the handler.",
      ),
      BUN_PACKAGE,
      trap(
        "cookies() after a write",
        "`getCookie` reads the request only. After `setCookie` in the same request it gives the old value.",
      ),
    ],
  },
  nuxt: {
    lead: "Hamur has the shape of Nuxt, and often its names. You keep Vue. You lose the auto-imports.",
    becomes: [
      row("nuxt.config.ts", "hamur.config.ts", "`defineConfig` takes a function. The codemod wraps the object."),
      row(
        "pages/, layouts/, composables/",
        "app/pages/, app/layouts/, app/composables/",
        "Nuxt 3 has them at the root. Hamur reads them in app/.",
      ),
      row(
        "auto-imports",
        'import { useState } from "@hamur/adapter-vue"',
        "Every name is imported where it is used. The codemod writes them.",
      ),
      row("definePageMeta({ … })", "export const meta", "The codemod does it."),
      row("middleware/auth.global.ts", "app/pages/_meta.ts", "A file name no longer makes it global."),
      row("plugins/01.auth.ts", "app/plugins/auth.ts", "The order goes into the plugin: `dependsOn` or `order`."),
      row("app.config.ts", "runtimeConfig.public", "There is no second app config."),
      row(
        "server/api/posts.get.ts",
        "defineHandler({ route, method })",
        "Exported from server/index.ts. A file name carries no path.",
      ),
      row(
        "@nuxt/image, @nuxt/content, @nuxtjs/i18n",
        "@hamur/image, @hamur/content, @hamur/i18n",
        "In `use` of the config.",
      ),
    ],
    codemod: {
      does: [
        "Writes hamur.config.ts from nuxt.config.ts",
        "Moves the root folders under app/",
        "Writes the imports that Nuxt added for you",
        "Turns definePageMeta into export const meta",
        "Puts modules that have a Hamur one into use",
        "Turns server files into handlers",
      ],
      leaves: [
        "The order of numbered plugins",
        "Everything the report marks “manual”, with file and line",
        "Nuxt modules without a Hamur one: they do not run",
        "Nuxt UI: the files are in its own guide",
      ],
    },
    wrong: [
      trap(
        "A Nuxt module that is not there",
        "Nuxt modules and Vite plugins do not run on Hamur. The report lists each one and what takes its place.",
      ),
      trap(
        "A name that is not imported",
        "There are no auto-imports. After the codemod, `hamur typecheck` names what is still missing.",
      ),
      trap(
        "Global middleware that stopped running",
        "The .global suffix means nothing here. Import it in app/pages/_meta.ts.",
      ),
      trap(
        "A plugin with a number",
        "01.auth.ts stops the scan. The codemod drops the number; the order is yours to write.",
      ),
      SECRETS,
      trap(
        "h3 and Nitro names",
        "A handler gets an event that holds a Web Request, and returns a value or a Response.",
      ),
    ],
  },
  "qwik-city": {
    lead: "You keep Qwik: its components, signals and MDX pages stay as they are. Hamur takes the place of its router.",
    becomes: [
      row(
        "src/routes/blog/index.tsx",
        "app/pages/blog/index.tsx",
        "The codemod moves it. `[param]` and `(group)` keep their form.",
      ),
      row("src/routes/layout.tsx", "app/layouts/default.tsx", "The layout of a folder becomes its parent page."),
      row("src/routes/404.tsx", "app/pages/_not-found.tsx"),
      row("routeLoader$", "reads + a GET handler", "The codemod writes both, for a loader it can rewrite."),
      row(
        "routeAction$, server$",
        "defineHandler",
        "A form posts to it with `<Form action={fn}>`, or `useAction($(fn))` calls it.",
      ),
      row("export const head", "meta.head", "A function becomes `useHead` in the page."),
      row("src/root.tsx", "app/app.tsx", "Only what sat inside the body, around `<Outlet />`."),
      row("useLocation()", "useRoute()", "`url.pathname` is `path`."),
      row("useNavigate()", "useRouter().navigate"),
      row("useDocumentHead()", undefined, "Hamur writes the head."),
    ],
    codemod: {
      does: [
        "Moves src/routes/ to app/pages/ and the other files of src/ to app/",
        "Turns a routeLoader$ into a handler that the page reads",
        "Turns onGet, onPost and the others of an endpoint into handlers",
        "Turns head into meta.head",
        "Writes hamur.config.ts, unless there is one",
        "Deletes src/entry.*",
      ],
      leaves: [
        "src/root.tsx, which becomes app/app.tsx",
        "routeAction$ and server$",
        "Named layouts, and pages that pick one with @",
        "Loaders it cannot rewrite: the report gives the reason",
      ],
    },
    wrong: [
      trap("An app on Qwik 1", "The codemod refuses it. Move to Qwik 2 first, with the command the guide names."),
      trap(
        "A guard that skips the data",
        "Route middleware does not run for the address of a handler. Give that handler the guard in its own `middleware` too.",
      ),
      trap(
        "A layout that lost its height",
        "Hamur’s root element sits between the body and the layout. If the body is a flex column, set `app.rootAttrs`.",
      ),
      SECRETS,
      TOO_MUCH,
      ENVIRONMENT,
    ],
  },
  "react-router": {
    lead: "Framework mode, or Remix. There is no codemod: the agent goes through the tables of the guide.",
    becomes: [
      row("loader", "reads + a GET handler", "The page names the handler in `reads`."),
      row("useLoaderData()", "useData(reads)", "Typed from the handler."),
      row(
        "action",
        "a handler + <Form action={fn}>",
        "One handler per intent. A form posts to it, with or without JavaScript.",
      ),
      row("useFetcher()", "useAction(fn, { instance })", "`instance` tells two rows apart."),
      row("meta", "useHead", "In the page."),
      row("ErrorBoundary", "_error.tsx", "For a folder. For one page it is x.error.tsx beside it."),
      row("routes/files.$.tsx", "files/[...path].tsx", "The splat gets a name."),
      row("a resource route", "a handler with route, raw: true", "It returns a Response."),
      row("root.tsx", "app/app.tsx + a layout", "Hamur writes the document."),
      row(
        "clientLoader, clientAction",
        "useAsyncData(key, fn, { server: false })",
        "Handlers run on the server. A component calls what runs only in the browser.",
      ),
      row("<NavLink>", "<Link>", "An active link has the class `router-link-active`. `app.link` can rename it."),
    ],
    order: [
      "The config and the environment variables",
      "root.tsx: the app file, the layout and the styles",
      allPages("each from its loader to its screen"),
      "Actions, resource routes, login and middleware",
      LAST_PARTS,
    ],
    wrong: [
      trap(
        "One action with many intents",
        "An action that switches on a hidden field becomes one handler for each case. Each form names its own.",
      ),
      trap(
        "A loader that was private",
        "A handler answers anyone who calls it. The check for the user that sat in a parent loader goes into the handler.",
      ),
      TOO_MUCH,
      SECRETS,
      COPIED_TYPES,
      ENVIRONMENT,
    ],
  },
  solidstart: {
    lead: "You keep Solid, on version 2. What moves is where the data and the server code live, by hand.",
    becomes: [
      row("src/routes/**", "app/pages/**", "One file per route."),
      row('"use server"', "defineHandler", "Exported from server/index.ts. It is a public endpoint."),
      row('query(fn, "posts")', "a GET handler", "Add `cache` to keep its answer."),
      row("createAsync(() => getPost(id))", "reads + useData(reads)", "The value is an accessor."),
      row('action(fn, "addPost")', "a handler + <Form action={fn}>", "It works without JavaScript."),
      row("useSubmission(addPost)", "useAction(fn)", "With `pending` and `state`."),
      row("src/routes/api/**", "handlers with a route", "In server/, one for each method."),
      row(
        "createMiddleware({ onRequest })",
        "defineServer({ middleware })",
        "What follows `await next()` is `onBeforeResponse`.",
      ),
      row("app.config.ts", "hamur.config.ts"),
      row(
        "useSession",
        "useSession(event, options)",
        "From `hamur/server`. The old cookie cannot be opened, so visitors sign in once more.",
      ),
      row(
        "entry-server.tsx",
        "app/documents/",
        "Hamur writes the document. `meta.document` picks a template for a page.",
      ),
      row(
        "export const ALL",
        'defineHandler({ method: "*" })',
        "With a `route` and `raw: true`. It answers every method.",
      ),
    ],
    order: [
      "The config, from app.config.ts, and the environment variables",
      "src/app.tsx, the layout and the styles",
      allPages("each query as a handler that its page reads"),
      "Actions, API routes, login and middleware",
      LAST_PARTS,
    ],
    wrong: [
      trap(
        "A route that holds its server code",
        "The page and the handler are two files here, so the build can keep the server code out of the browser.",
      ),
      trap("A server function anyone can call", "A handler has an address. It checks its input and who asks."),
      SECRETS,
      TOO_MUCH,
      trap(
        "A component written for Solid 1",
        "SolidStart runs on Solid 1 and the adapter needs Solid 2. Each component is checked against it.",
      ),
      ENVIRONMENT,
    ],
  },
  sveltekit: {
    lead: "You keep Svelte. The codemod moves the pages and turns the loads it can into handlers.",
    becomes: [
      row("src/routes/blog/+page.svelte", "app/pages/blog.svelte", "The codemod moves it."),
      row("src/routes/+layout.svelte", "app/layouts/default.svelte", "The layout of a folder becomes its parent page."),
      row("load in +page.server.ts", "reads + a GET handler", "The page reads it with `useData(reads)`."),
      row("actions", "a handler + Form", "One handler for each action."),
      row("+server.ts", "a handler with route, raw: true", "One for each method."),
      row("hooks.server.ts", "defineServer({ middleware })", "`event.locals` is `event.context`."),
      row("goto()", "navigateTo()", "From `@hamur/adapter-svelte`."),
      row("$lib/…", "#app/lib/…", "The files move to app/lib/."),
      row("$env/static/private", "#hamur/env/private", "Listed in app/env.ts, with a schema."),
      row("static/", "public/"),
      row("applyAction, deserialize", undefined, "`useAction(fn)` holds the result."),
    ],
    codemod: {
      does: [
        "Moves +page.svelte files to app/pages/, and the root layout to app/layouts/",
        "Moves src/params/ to app/params/",
        "Turns a load into a GET handler that the page reads",
        "Turns each method of a +server.ts into a handler of server/routes/",
      ],
      leaves: [
        "The layouts of folders",
        "Form actions, hooks and environment variables",
        "A load that uses $app, $env, $lib or a rest param: the report gives the reason",
        "svelte.config.js: the report names each key",
      ],
    },
    wrong: [
      trap(
        "A page that still reads data",
        "The `data` prop is gone. A page reads `useData(reads)`, and each value is `data.value.<name>`.",
      ),
      trap(
        "An error page without its menu",
        "app/error.svelte replaces the layout. To show the error inside it, write app/pages/_error.svelte.",
      ),
      trap("$lib/server without an alias", "It has none here. A handler imports the file with a relative path."),
      OPEN_HANDLER,
      TOO_MUCH,
      ENVIRONMENT,
    ],
  },
  "tanstack-start": {
    lead: "You keep React. There is no codemod: each createFileRoute is split into its page and its handlers.",
    becomes: [
      row("posts.$postId.tsx", "app/pages/posts/[postId].tsx", "A dotted name becomes a folder."),
      row("$.tsx", "[...path].tsx", "The splat gets a name."),
      row("__root.tsx", "app/app.tsx + a layout", "Hamur writes the document."),
      row("loader", "reads + a GET handler", "The page names the handler in `reads`."),
      row("Route.useLoaderData()", "useData(reads)", "Typed from the handler."),
      row("validateSearch", "export const search", "Zod, Valibot and ArkType schemas work as they are."),
      row("loaderDeps", 'searchParam("page")', "In the input of a read."),
      row("beforeLoad", "route middleware", "It steers. It guards no data."),
      row("createServerFn()", "defineHandler()", "`POST` is the default."),
      row("server: { handlers }", "a handler with route, raw: true", "One for each method."),
      row("createMiddleware()", "defineMiddleware()", "From `hamur/app`."),
      row("redirect({ to })", "redirect(to)", "302 where TanStack answers 307. `redirect(to, 307)` keeps it."),
    ],
    order: [
      "The config and the environment variables",
      "__root.tsx: the app file, the layout and the styles",
      allPages("each component in its page and each loader in a handler"),
      "Server functions, server routes, login and middleware",
      LAST_PARTS,
    ],
    wrong: [
      trap(
        "beforeLoad as the only lock",
        "In the browser a user can skip route middleware. The handler checks who asks.",
      ),
      trap(
        "An address that answers 400",
        "An invalid query is an error by default. `meta.searchError` can drop the wrong keys instead.",
      ),
      SECRETS,
      TOO_MUCH,
      COPIED_TYPES,
      ENVIRONMENT,
    ],
  },
  vike: {
    lead: "You keep React, Vue or Solid. There is no codemod: the tables of the guide are the checklist.",
    becomes: [
      row("pages/product/@id/+Page.tsx", "app/pages/product/[id].tsx", "One file per route."),
      row("+data", "reads + a GET handler", "The page names the handler in `reads`."),
      row("+guard", "middleware + a check in the handler", "The handler guards the data on every call."),
      row("+Layout", "app/layouts/", "`default` wraps every page."),
      row("+Wrapper", "app/app.tsx", "It renders `Outlet`."),
      row("+Head, +title", "useHead", "In the page."),
      row("pages/+config.js", "hamur.config.ts", "For one folder it is _meta.ts there."),
      row("+onBeforeRoute", "app/reroute.ts"),
      row("+redirects", "routeRules", "In hamur.config.ts. 307 unless you give a status."),
      row("+server", "server/index.ts", "A Hono, Express or Connect app mounts into it."),
      row("+onRenderClient", undefined, "The adapter hydrates."),
    ],
    order: [
      "The config, from the root +config.js and vite.config.ts",
      "The layout, the wrapper and the styles",
      allPages("each +data as a handler"),
      "Guards, reroutes and the server",
      LAST_PARTS,
    ],
    wrong: [
      trap(
        "A guard in one place",
        "Route middleware only makes a navigation quick. A page that matters has a request step, and a check in its handler.",
      ),
      trap(
        "Looking for pageContext",
        "No object holds the request, the route and the data. Each has its own hook: `useRoute`, `useData`, `useApp`.",
      ),
      SECRETS,
      TOO_MUCH,
      COPIED_TYPES,
      ENVIRONMENT,
    ],
  },
  vite: {
    lead: "There is no guide and no codemod. The app can start as it is, without server rendering, and take more later.",
    becomes: [
      BY_THE_SKILL.route("a route of your router"),
      row("a single-page app", "ssr: false", "It can start this way, and render on the server later."),
      BY_THE_SKILL.endpoint("an endpoint beside the app"),
      row("a backend in another language", "stays", "It keeps running. Handlers call it."),
      row("your components", "the same components", "With the adapter of your UI library."),
    ],
    order: [...NO_GUIDE_ORDER, "The layout and the styles", allPages("each from its data to its screen"), LAST_PARTS],
    wrong: [
      SECRETS,
      trap(
        "Code that expects the browser",
        "With server rendering on, a page also renders where there is no window. `ssr: false` puts that off.",
      ),
      TOO_MUCH,
      OPEN_HANDLER,
      COPIED_TYPES,
      ENVIRONMENT,
    ],
  },
}
