# Migration report: Nuxt

`hamur migrate nuxt` read 21 files: 75 uses, 20 same, 48 manual, 7 none. `--write` rewrites 67 of them.

| Source | Hamur | Status | Where | Rewrite | Note |
|---|---|---|---|---|---|
| `app.vue` | `app/app.vue` | same | `app.vue:1` | done | – |
| `<NuxtLayout>` | `meta.layout` | manual | `app.vue:2` | done | layouts apply by name, from `meta.layout`; the element goes and its children stay |
| `<NuxtPage>` | `Outlet` (`@hamur/adapter-vue`) | manual | `app.vue:3` | done | another name; used without an import |
| `components/**` | `app/components/` | same | `components/MovieCard.vue:1` | done | – |
| `<NuxtLink>` | `Link` (`@hamur/adapter-vue`) | manual | `components/MovieCard.vue:6` | done | another name; used without an import |
| `composables/**` | `app/composables/` | same | `composables/counter.ts:1` | done | – |
| `useState` | `useState` (`@hamur/adapter-vue`) | manual | `composables/counter.ts:2` | done | a key is needed: `useState("name", init)`, or a `defineState` key; used without an import |
| `computed` | `computed` (`vue`) | manual | `composables/counter.ts:5` | done | used without an import; Hamur has no auto-imports |
| `error.vue` | `app/error.vue` | same | `error.vue:1` | done | – |
| `NuxtError` | `ErrorPageProps` (`hamur/app`) | manual | `error.vue:2` | done | the type of the `error` prop of `app/error.vue`, with `status` and `statusText` |
| `.statusCode` | `status` | manual | `app/error.vue:8` | no | the errors of Hamur, and the JSON body of an API's error, have `status`; another package's object keeps its own name |
| `.statusMessage` | `statusText` | manual | `app/error.vue:8` | no | the errors of Hamur, and the JSON body of an API's error, have `statusText`; another package's object keeps its own name |
| `layouts/**` | `app/layouts/` | same | `layouts/admin.vue:1` | done | – |
| `isNuxtError` | `isHamurError` (`hamur/app`) | manual | `middleware/auth.ts:1` | done | another name |
| `middleware/**` | `app/middleware/` | same | `middleware/auth.ts:1` | done | – |
| `defineNuxtRouteMiddleware` | `defineRouteMiddleware` (`hamur/app`) | manual | `middleware/auth.ts:3` | done | the arguments are `(to, from, { state, app, event })`; used without an import |
| `navigateTo` | `navigateTo` (`@hamur/adapter-vue`) | manual | `middleware/auth.ts:4` | done | used without an import; Hamur has no auto-imports |
| `useCookie` | `useCookie` (`hamur/app`) | manual | `middleware/auth.ts:4` | done | in a route middleware it takes the app and `get()` reads it: `useCookie(name, { app }).get()` |
| `abortNavigation` | `abortNavigation` (`hamur/app`) | manual | `middleware/auth.ts:5` | done | used without an import; Hamur has no auto-imports |
| `useError` | `useError` (`@hamur/adapter-vue`) | manual | `app/middleware/auth.ts:6` | no | a component's; a route middleware runs before the page, so it has no error to read |
| `nuxt.config.ts` | `hamur.config.ts` | same | `nuxt.config.ts:1` | done | – |
| `defineNuxtConfig` | `defineConfig` (`hamur`) | manual | `nuxt.config.ts:2` | done | another name; used without an import |
| `compatibilityDate` | – | none | `nuxt.config.ts:3` | done | remove it; Hamur has no compatibility date |
| `@nuxt/image` | `@hamur/image` | manual | `nuxt.config.ts:4` | done | `bun add @hamur/image`; `<NuxtImg>` becomes `Img` of `@hamur/image/vue` |
| `@nuxt/ui` | – | none | `nuxt.config.ts:4` | done | does not run; its components run through a Bun plugin of your own, see `docs/nuxt-ui.md` |
| `@nuxtjs/color-mode` | – | none | `nuxt.config.ts:4` | done | write the `useColorMode` composable of `docs/nuxt-ui.md`, which keeps the key `nuxt-color-mode` |
| `@pinia/nuxt` | `pinia` | manual | `nuxt.config.ts:4` | done | `pinia` runs from an app plugin that you write, see `docs/recipes/pinia.md` |
| `modules` | `use` | same | `nuxt.config.ts:4` | done | – |
| `devtools` | – | none | `nuxt.config.ts:5` | done | its options go in the call of a module: `bun add -d @hamur/devtools`, then `devtools({ … })` in `use` |
| `ui` | – | none | `nuxt.config.ts:6` | done | the options of `@nuxt/ui`; remove it |
| `app.head` | `app.head` | same | `nuxt.config.ts:8` | done | – |
| `app.pageTransition` | `app.pageTransition` | same | `nuxt.config.ts:9` | done | – |
| `runtimeConfig` | `runtimeConfig` | manual | `hamur.config.ts:11` | no | a `NUXT_` variable no longer replaces a key: declare each one in `app/env.ts` and write `env("NAME")` as the value |
| `routeRules` | `routeRules` | same | `nuxt.config.ts:14` | done | – |
| `nitro.preset` | `preset` | same | `nuxt.config.ts:18` | done | – |
| `colorMode` | – | none | `nuxt.config.ts:20` | done | the options of `@nuxtjs/color-mode`; remove it |
| `@nuxt/image` | `@hamur/image` | manual | `package.json:5` | no | `bun add @hamur/image`; `<NuxtImg>` becomes `Img` of `@hamur/image/vue` |
| `@pinia/nuxt` | `pinia` | manual | `package.json:6` | no | `pinia` runs from an app plugin that you write, see `docs/recipes/pinia.md` |
| `nuxt` | `hamur`, `@hamur/adapter-vue` | manual | `package.json:7` | no | `bun remove nuxt`, then `bun add hamur @hamur/adapter-vue` |
| `@nuxtjs/color-mode` | – | none | `package.json:12` | no | write the `useColorMode` composable of `docs/nuxt-ui.md`, which keeps the key `nuxt-color-mode` |
| `pages/**` | `app/pages/` | same | `pages/admin.vue:1` | done | – |
| `definePageMeta` | `export const meta` | manual | `pages/admin.vue:2` | done | a plain object that `satisfies PageMeta`, in a `<script lang="ts">` block of its own; used without an import |
| `useNuxtApp` | `useApp` (`@hamur/adapter-vue`) | manual | `pages/admin.vue:3,4` | done | the app holds `state`, `hooks`, `config` and what plugins `provide`, without a `$` before its name; used without an import |
| `pages/**` | `app/pages/` | same | `pages/cart.vue:1` | done | – |
| `useCartStore` | `useCartStore` (`#app/stores/cart.ts`) | manual | `pages/cart.vue:2` | done | used without an import; Hamur has no auto-imports |
| `pages/**` | `app/pages/` | same | `pages/index.vue:1` | done | – |
| `useFetch` | `useFetch` (`@hamur/adapter-vue`) | manual | `pages/index.vue:2` | done | used without an import; Hamur has no auto-imports |
| `useCounter` | `useCounter` (`#app/composables/counter.ts`) | manual | `pages/index.vue:3` | done | used without an import; Hamur has no auto-imports |
| `useHead` | `useHead` (`@hamur/adapter-vue`) | manual | `pages/index.vue:4` | done | used without an import; Hamur has no auto-imports |
| `<MovieCard>` | `MovieCard` (`#app/components/MovieCard.vue`) | manual | `pages/index.vue:9` | done | used without an import; Hamur has no auto-imports |
| `<NuxtLink>` | `Link` (`@hamur/adapter-vue`) | manual | `pages/index.vue:10` | done | another name; used without an import |
| `pages/**` | `app/pages/` | same | `pages/refs.vue:1` | done | – |
| `useTemplateRef` | `useTemplateRef` (`vue`) | manual | `pages/refs.vue:2` | done | used without an import; Hamur has no auto-imports |
| `h` | `h` (`vue`) | manual | `pages/refs.vue:3` | done | used without an import; Hamur has no auto-imports |
| `plugins/*` | `app/plugins/analytics.ts` | manual | `plugins/01.analytics.ts:1` | done | a number prefix in a plugin file name fails the scan and is dropped; the order is `dependsOn` or `order` in `definePlugin` now |
| `defineNuxtPlugin` | `definePlugin` (`hamur/app`) | manual | `plugins/format.ts:1` | done | `order` and `dependsOn` replace `enforce` and a `01.` file name prefix, which fails the scan; used without an import |
| `plugins/**` | `app/plugins/` | same | `plugins/format.ts:1` | done | – |
| `defineEventHandler` | `defineHandler` (`hamur/server`) | manual | `server/api/local.get.ts:1` | done | a handler with a `route` and a `method`, exported from `server/index.ts`; used without an import |
| `listMovies` | `listMovies` (`../utils/movies.ts`) | manual | `server/api/local.get.ts:1` | done | used without an import; Hamur has no auto-imports |
| `server/api/**` | `server/index.ts` | manual | `server/api/local.get.ts:1` | done | a route is a `defineHandler` with a `route` and a `method`; a file name carries no path |
| `getQuery` | `getQuery` (`hamur/server`) | same | `server/api/movies.get.ts:1` | done | – |
| `server/api/**` | `server/index.ts` | manual | `server/api/movies.get.ts:1` | done | a route is a `defineHandler` with a `route` and a `method`; a file name carries no path |
| `defineEventHandler` | `defineHandler` (`hamur/server`) | manual | `server/api/movies.get.ts:3` | done | a handler with a `route` and a `method`, exported from `server/index.ts`; used without an import |
| `useRuntimeConfig` | `useRuntimeConfig` (`hamur/server`) | manual | `server/api/movies.get.ts:5` | done | used without an import; Hamur has no auto-imports |
| `$fetch` | `$fetch` (`hamur/server`) | manual | `server/api/movies.get.ts:6` | done | used without an import; Hamur has no auto-imports |
| `defineEventHandler` | `defineHandler` (`hamur/server`) | manual | `server/api/user.ts:1` | done | a handler with a `route` and a `method`, exported from `server/index.ts` |
| `getQuery` | `getQuery` (`hamur/server`) | same | `server/api/user.ts:1` | done | – |
| `server/api/**` | `server/index.ts` | manual | `server/api/user.ts:1` | done | a route is a `defineHandler` with a `route` and a `method`; a file name carries no path |
| `defineEventHandler` | `defineMiddleware` (`hamur/server`) | manual | `server/middleware/1.powered.ts:1` | done | a step before each request takes `({ event })`; it goes in `middleware` of `defineServer` |
| `server/middleware/**` | `middleware` of `defineServer` | manual | `server/middleware/1.powered.ts:1` | done | listed in `server/index.ts`, in the order written |
| `setResponseHeader` | `setHeader` (`hamur/server`) | manual | `server/middleware/1.powered.ts:2` | done | another name; used without an import |
| `Movie` | `Movie` (`#shared/types/movie.ts`) | manual | `server/utils/movies.ts:1` | done | used without an import; Hamur has no auto-imports |
| `defineStore` | `defineStore` (`pinia`) | manual | `stores/cart.ts:1` | done | added by `@pinia/nuxt`; used without an import |
| `stores/**` | `app/stores/` | same | `stores/cart.ts:1` | done | – |
| `Movie` | `Movie` (`#shared/types/movie.ts`) | manual | `stores/cart.ts:2` | done | used without an import; Hamur has no auto-imports |
