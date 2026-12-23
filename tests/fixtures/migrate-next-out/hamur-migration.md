# Migration report: Next.js

`hamur migrate next` read 11 files: 38 uses, 7 same, 24 manual, 7 none. `--write` rewrites 14 of them.

| Source | Hamur | Status | Where | Rewrite | Note |
|---|---|---|---|---|---|
| `app/**/page.*` | `app/pages/blog/[slug].tsx` | same | `app/blog/[slug]/page.tsx:1` | done | – |
| `next/image` | `Img` (`@hamur/image/react`) | manual | `app/pages/blog/[slug].tsx:1` | no | with `@hamur/image` in `use`; `alt` is required |
| `notFound` | `notFound` (`hamur/app`) | same | `app/blog/[slug]/page.tsx:2` | done | – |
| `metadata` | `useHead` (`@hamur/adapter-react`) | manual | `app/pages/blog/[slug].tsx:5` | no | a static `metadata` is `useHead` in the page; a root layout's is `app.head`, and `useSeoMeta` writes Open Graph and Twitter tags |
| `generateStaticParams` | `entries` in the page | manual | `app/pages/blog/[slug].tsx:7` | no | `export const entries` is a literal list of the params of each path, or a handler imported from `#server` that returns it |
| `async default` | `reads` in the page | manual | `app/pages/blog/[slug].tsx:11` | no | move the data read into a `GET` handler in `server/`, name it in `export const reads` of the page or layout and take its data from `useData(reads)`; a `notFound()` or `redirect()` that depends on the data is thrown in the handler and decides the response |
| `"use server"` | `defineHandler` (`hamur/server`) | manual | `app/blog/actions.ts:1` | no | there is no directive; a handler is an export of `server/index.ts`, and a form posts to it with `Form action={fn}` |
| `"use client"` | – | none | `app/blog/like-button.tsx:1` | done | remove it; every component renders on the server and hydrates in the browser |
| `cacheLife` | `cacheLife` (`hamur/server`) | manual | `lib/rates.ts:1` | no | takes the event: `cacheLife(event, profile)` in a cached `GET` handler, or `cache: { profile }` of it |
| `cacheTag` | `cacheTag` (`hamur/server`) | manual | `lib/rates.ts:1` | no | takes the event: `await cacheTag(event, tag)` in a cached `GET` handler, or `cache: { tags }` of it |
| `connection` | – | none | `lib/rates.ts:2` | no | remove it; a page renders on each request unless a route rule prerenders it |
| `"use cache"` | `cache` | manual | `lib/rates.ts:5` | no | `cache: { maxAge }` on the `GET` handler that reads the data, or an `isr` or `prerender` route rule for the whole page; an answer that depends on who asks has no `cache` |
| `process.env` | `app/env.ts` | manual | `lib/rates.ts:8` | no | each variable is an entry of `defineEnv`, read from `#hamur/env/private` on the server; a `NEXT_PUBLIC_` one has `public: true` and comes from `#hamur/env/public`, since `process.env` in client code fails the build |
| `NextRequest` | `event.request` | manual | `middleware.ts:1` | no | a plain `Request`, on the event |
| `NextResponse` | `Response` | manual | `middleware.ts:1` | no | a plain `Response`; a request step returns `rewrite(path)` or `redirect(to)` |
| `middleware.*` | `defineServer({ middleware })` | manual | `middleware.ts:1` | no | a request step in `server/index.ts`; `NextResponse.rewrite(url)` becomes `return rewrite(path)` and `NextResponse.redirect(url)` `return redirect(to, 307)`; it does not run on a client navigation, so each handler that a guarded page reads checks the user too |
| `next` | – | none | `next.config.ts:1` | no | Next's types; `useData(reads)` has the type of what the handlers return |
| `next.config.*` | `hamur.config.ts` | manual | `next.config.ts:1` | no | with `defineConfig` of `hamur` and `framework: "react"`; each key has a row of its own |
| `reactStrictMode` | `react.strictMode` | manual | `next.config.ts:4` | no | `true` when it is not set |
| `cacheComponents` | – | none | `next.config.ts:5` | no | remove it; a page renders on each request, and `cache` of a handler or a route rule says what is kept |
| `basePath` | `app.baseURL` | manual | `next.config.ts:6` | no | it ends with `/` |
| `images` | `image` | manual | `next.config.ts:7` | no | with `@hamur/image` in `use` |
| `redirects` | `routeRules` | manual | `next.config.ts:8` | no | each `{ source, destination }` becomes `routeRules[source] = { redirect: destination }`, 307 as `permanent: false`, and `permanent: true` is `status: 308`; a target with no `**` or `:name` drops the query, which Next keeps |
| `next` | `hamur`, `@hamur/adapter-react` | manual | `package.json:5` | no | `bun remove next`, then `bun add hamur @hamur/adapter-react` |
| `next-themes` | – | none | `package.json:6` | no | not in the migration table |
| `next` | – | none | `server/api/hello.ts:1` | no | Next's types; `useData(reads)` has the type of what the handlers return |
| `pages/api/**` | `server/api/hello.ts` | manual | `pages/api/hello.ts:1` | done | a `(req, res)` function becomes `defineHandler({ route, raw: true })`, exported from `server/index.ts` |
| `next/head` | `useHead` (`@hamur/adapter-react`) | manual | `pages/index.tsx:1` | done | a hook the component calls, not an element |
| `pages/**` | `app/pages/index.tsx` | same | `pages/index.tsx:1` | done | – |
| `next/link` | `Link` (`@hamur/adapter-react`) | same | `pages/index.tsx:2` | done | – |
| `useRouter` | `useRouter` (`@hamur/adapter-react`) | manual | `pages/index.tsx:3` | done | `query` is `useRoute().query`; `push` and `replace` take a path |
| `next` | – | none | `app/pages/posts/[id].tsx:1` | no | Next's types; `useData(reads)` has the type of what the handlers return |
| `pages/**` | `app/pages/posts/[id].tsx` | same | `pages/posts/[id].tsx:1` | done | – |
| `next/head` | `useHead` (`@hamur/adapter-react`) | manual | `pages/posts/[id].tsx:2` | done | a hook the component calls, not an element |
| `next/link` | `Link` (`@hamur/adapter-react`) | same | `pages/posts/[id].tsx:3` | done | – |
| `getServerSideProps` | `reads` in the page | manual | `pages/posts/[id].tsx:10` | done | the handler gets `{ params, query }`, the page names it in `export const reads` and takes its props from `useData(reads)`; `{ notFound: true }` and `{ redirect }` become `createError` and `redirect` in the handler; its body is a handler now, which has an address of its own: check what it answers to a caller that is not the page |
| `getServerSideProps` | `reads` in the page | manual | `pages/posts/index.tsx:1` | done | the handler gets `{ params, query }`, the page names it in `export const reads` and takes its props from `useData(reads)`; `{ notFound: true }` and `{ redirect }` become `createError` and `redirect` in the handler; its body is a handler now, which has an address of its own: check what it answers to a caller that is not the page |
| `pages/**` | `app/pages/posts/index.tsx` | same | `pages/posts/index.tsx:1` | done | – |
