# Migration report: Nuxt

`hamur migrate nuxt` read 13 files: 53 uses, 16 same, 31 manual, 6 none. `--write` rewrites 49 of them.

| Source | Hamur | Status | Where | Rewrite | Note |
|---|---|---|---|---|---|
| `app.vue` | `app/app.vue` | same | `app.vue:1` | yes | – |
| `<NuxtLayout>` | `meta.layout` | manual | `app.vue:2` | yes | layouts apply by name, from `meta.layout`; the element goes and its children stay |
| `<NuxtPage>` | `Outlet` (`@hamur/adapter-vue`) | manual | `app.vue:3` | yes | another name; used without an import |
| `components/**` | `app/components/` | same | `components/MovieCard.vue:1` | yes | – |
| `<NuxtLink>` | `Link` (`@hamur/adapter-vue`) | manual | `components/MovieCard.vue:6` | yes | another name; used without an import |
| `composables/**` | `app/composables/` | same | `composables/counter.ts:1` | yes | – |
| `useState` | `useState` (`@hamur/adapter-vue`) | manual | `composables/counter.ts:2` | yes | a key is needed: `useState("name", init)`, or a `defineState` key; used without an import |
| `computed` | `computed` (`vue`) | manual | `composables/counter.ts:5` | yes | used without an import; Hamur has no auto-imports |
| `layouts/**` | `app/layouts/` | same | `layouts/admin.vue:1` | yes | – |
| `isNuxtError` | `isHamurError` (`hamur/app`) | manual | `middleware/auth.ts:1` | yes | another name |
| `middleware/**` | `app/middleware/` | same | `middleware/auth.ts:1` | yes | – |
| `defineNuxtRouteMiddleware` | `defineRouteMiddleware` (`hamur/app`) | manual | `middleware/auth.ts:3` | yes | the arguments are `(to, from, { state, app, event })`; used without an import |
| `navigateTo` | `navigateTo` (`@hamur/adapter-vue`) | manual | `middleware/auth.ts:4` | yes | used without an import; Hamur has no auto-imports |
| `useCookie` | `useCookie` (`@hamur/adapter-vue`) | manual | `middleware/auth.ts:4` | yes | used without an import; Hamur has no auto-imports |
| `abortNavigation` | `abortNavigation` (`hamur/app`) | manual | `middleware/auth.ts:5` | yes | used without an import; Hamur has no auto-imports |
| `useError` | `useError` (`@hamur/adapter-vue`) | manual | `middleware/auth.ts:5` | yes | used without an import; Hamur has no auto-imports |
| `nuxt.config.ts` | `hamur.config.ts` | same | `nuxt.config.ts:1` | yes | – |
| `defineNuxtConfig` | `defineConfig` (`hamur`) | manual | `nuxt.config.ts:2` | yes | another name; used without an import |
| `compatibilityDate` | – | none | `nuxt.config.ts:3` | yes | remove it; Hamur has no compatibility date |
| `@nuxt/image` | `@hamur/image` | manual | `nuxt.config.ts:4` | yes | `bun add @hamur/image`; `<NuxtImg>` becomes `Img` of `@hamur/image/vue` |
| `@nuxt/ui` | – | none | `nuxt.config.ts:4` | yes | does not run; its components run through a Bun plugin of your own, see `docs/nuxt-ui.md` |
| `@nuxtjs/color-mode` | – | none | `nuxt.config.ts:4` | yes | write the `useColorMode` composable of `docs/nuxt-ui.md`, which keeps the key `nuxt-color-mode` |
| `modules` | `modules` | same | `nuxt.config.ts:4` | yes | – |
| `ui` | – | none | `nuxt.config.ts:5` | yes | the options of `@nuxt/ui`; remove it |
| `app.head` | `app.head` | same | `nuxt.config.ts:7` | yes | – |
| `app.pageTransition` | `app.pageTransition` | same | `nuxt.config.ts:8` | yes | – |
| `runtimeConfig` | `runtimeConfig` | same | `nuxt.config.ts:10` | no | value is not a literal; move it by hand |
| `nitro.preset` | `preset` | same | `nuxt.config.ts:14` | yes | – |
| `colorMode` | – | none | `nuxt.config.ts:16` | yes | the options of `@nuxtjs/color-mode`; remove it |
| `@nuxt/image` | `@hamur/image` | manual | `package.json:5` | no | `bun add @hamur/image`; `<NuxtImg>` becomes `Img` of `@hamur/image/vue` |
| `nuxt` | `hamur`, `@hamur/adapter-vue` | manual | `package.json:6` | no | `bun remove nuxt`, then `bun add hamur @hamur/adapter-vue` |
| `@nuxtjs/color-mode` | – | none | `package.json:10` | no | write the `useColorMode` composable of `docs/nuxt-ui.md`, which keeps the key `nuxt-color-mode` |
| `pages/**` | `app/pages/` | same | `pages/admin.vue:1` | yes | – |
| `definePageMeta` | `export const meta` | manual | `pages/admin.vue:2` | yes | a plain object that `satisfies PageMeta`, in a `<script lang="ts">` block of its own; used without an import |
| `useNuxtApp` | `useApp` (`@hamur/adapter-vue`) | manual | `pages/admin.vue:3` | yes | the app holds `state`, `hooks`, `config` and what plugins `provide`; used without an import |
| `pages/**` | `app/pages/` | same | `pages/index.vue:1` | yes | – |
| `useFetch` | `useFetch` (`@hamur/adapter-vue`) | manual | `pages/index.vue:2` | yes | used without an import; Hamur has no auto-imports |
| `useCounter` | `useCounter` (`#app/composables/counter.ts`) | manual | `pages/index.vue:3` | yes | used without an import; Hamur has no auto-imports |
| `useHead` | `useHead` (`@hamur/adapter-vue`) | manual | `pages/index.vue:4` | yes | used without an import; Hamur has no auto-imports |
| `<MovieCard>` | `MovieCard` (`#app/components/MovieCard.vue`) | manual | `pages/index.vue:9` | yes | used without an import; Hamur has no auto-imports |
| `<NuxtLink>` | `Link` (`@hamur/adapter-vue`) | manual | `pages/index.vue:10` | yes | another name; used without an import |
| `pages/**` | `app/pages/` | same | `pages/refs.vue:1` | yes | – |
| `useTemplateRef` | `useTemplateRef` (`vue`) | manual | `pages/refs.vue:2` | yes | used without an import; Hamur has no auto-imports |
| `h` | `h` (`vue`) | manual | `pages/refs.vue:3` | yes | used without an import; Hamur has no auto-imports |
| `plugins/*` | `app/plugins/analytics.ts` | manual | `plugins/01.analytics.ts:1` | yes | a number prefix in a plugin file name fails the scan and is dropped; the order is `dependsOn` or `order` in `definePlugin` now |
| `getQuery` | `getQuery` (`hamur/server`) | same | `server/api/movies.get.ts:1` | yes | – |
| `server/api/**` | `server/index.ts` | manual | `server/api/movies.get.ts:1` | yes | a route is a `defineHandler` with a `route` and a `method`; a file name carries no path |
| `defineEventHandler` | `defineHandler` (`hamur/server`) | manual | `server/api/movies.get.ts:3` | yes | a handler with a `route` and a `method`, exported from `server/index.ts`; used without an import |
| `useRuntimeConfig` | `useRuntimeConfig` (`hamur/server`) | manual | `server/api/movies.get.ts:5` | yes | used without an import; Hamur has no auto-imports |
| `$fetch` | `$fetch` (`hamur/server`) | manual | `server/api/movies.get.ts:6` | yes | used without an import; Hamur has no auto-imports |
| `defineEventHandler` | `defineHandler` (`hamur/server`) | manual | `server/api/user.ts:1` | yes | a handler with a `route` and a `method`, exported from `server/index.ts` |
| `getQuery` | `getQuery` (`hamur/server`) | same | `server/api/user.ts:1` | yes | – |
| `server/api/**` | `server/index.ts` | manual | `server/api/user.ts:1` | yes | a route is a `defineHandler` with a `route` and a `method`; a file name carries no path |
