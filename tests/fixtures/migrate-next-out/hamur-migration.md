# Migration report: Next.js

`hamur migrate next` read 10 files: 32 uses, 7 same, 19 manual, 6 none. `--write` rewrites 14 of them.

| Source | Hamur | Status | Where | Rewrite | Note |
|---|---|---|---|---|---|
| `app/**/page.*` | `app/pages/blog/[slug].tsx` | same | `app/blog/[slug]/page.tsx:1` | done | – |
| `next/image` | `Img` (`@hamur/image/react`) | manual | `app/pages/blog/[slug].tsx:1` | no | with `@hamur/image` in `modules`; `alt` is required |
| `notFound` | `notFound` (`hamur/app`) | same | `app/blog/[slug]/page.tsx:2` | done | – |
| `metadata` | `useHead` (`@hamur/adapter-react`) | manual | `app/pages/blog/[slug].tsx:5` | no | a static `metadata` is `useHead` in the page; a root layout's is `app.head`, and `useSeoMeta` writes Open Graph and Twitter tags |
| `generateStaticParams` | `entries` (`x.load.ts`) | manual | `app/pages/blog/[slug].tsx:7` | no | it returns the params of each path |
| `async default` | `useAsyncData(handler, input)` in the page | manual | `app/pages/blog/[slug].tsx:11` | no | move the data read into a handler in `server/` and call it in the page with `useAsyncData`, with no `load`; only a component that calls `notFound()` or `redirect()`, or otherwise decides the response from its data, reads it in a `load` (`x.load.ts`) that calls the handler |
| `"use server"` | `defineHandler` (`hamur/server`) | manual | `app/blog/actions.ts:1` | no | there is no directive; a handler is an export of `server/index.ts`, and a form posts to it with `Form action={fn}` |
| `"use client"` | – | none | `app/blog/like-button.tsx:1` | done | remove it; every component renders on the server and hydrates in the browser |
| `NextRequest` | `event.request` | manual | `middleware.ts:1` | no | a plain `Request`, on the event |
| `NextResponse` | `Response` | manual | `middleware.ts:1` | no | a plain `Response`; a request step returns `rewrite(path)` or `redirect(to)` |
| `middleware.*` | `defineServer({ middleware })` | manual | `middleware.ts:1` | no | a request step in `server/index.ts`; `NextResponse.rewrite(url)` becomes `return rewrite(path)` |
| `next` | – | none | `next.config.ts:1` | no | Next's types; type a `load` with `Load` of `hamur/app` |
| `next.config.*` | `hamur.config.ts` | manual | `next.config.ts:1` | no | with `defineConfig` of `hamur` and `framework: "react"`; each key has a row of its own |
| `reactStrictMode` | – | none | `next.config.ts:4` | no | remove it |
| `basePath` | `app.baseURL` | manual | `next.config.ts:5` | no | it ends with `/` |
| `images` | `image` | manual | `next.config.ts:6` | no | with `@hamur/image` in `modules` |
| `redirects` | `routeRules` | manual | `next.config.ts:7` | no | value is not a literal; move it by hand |
| `next` | `hamur`, `@hamur/adapter-react` | manual | `package.json:5` | no | `bun remove next`, then `bun add hamur @hamur/adapter-react` |
| `next-themes` | – | none | `package.json:6` | no | not in the migration table |
| `next` | – | none | `server/api/hello.ts:1` | no | Next's types; type a `load` with `Load` of `hamur/app` |
| `pages/api/**` | `server/api/hello.ts` | manual | `pages/api/hello.ts:1` | done | a `(req, res)` function becomes `defineHandler({ route, raw: true })`, exported from `server/index.ts` |
| `next/head` | `useHead` (`@hamur/adapter-react`) | manual | `pages/index.tsx:1` | done | a hook the component calls, not an element |
| `pages/**` | `app/pages/index.tsx` | same | `pages/index.tsx:1` | done | – |
| `next/link` | `Link` (`@hamur/adapter-react`) | same | `pages/index.tsx:2` | done | – |
| `useRouter` | `useRouter` (`@hamur/adapter-react`) | manual | `pages/index.tsx:3` | done | `query` is `useRoute().query`; `push` and `replace` take a path |
| `next` | – | none | `app/pages/posts/[id].tsx:1` | no | Next's types; type a `load` with `Load` of `hamur/app` |
| `pages/**` | `app/pages/posts/[id].tsx` | same | `pages/posts/[id].tsx:1` | done | – |
| `next/head` | `useHead` (`@hamur/adapter-react`) | manual | `pages/posts/[id].tsx:2` | done | a hook the component calls, not an element |
| `next/link` | `Link` (`@hamur/adapter-react`) | same | `pages/posts/[id].tsx:3` | done | – |
| `getServerSideProps` | `useAsyncData(handler, input)` in the page | manual | `pages/posts/[id].tsx:10` | done | the handler gets `{ params, query }` and the page calls it with `useAsyncData`; `{ notFound: true }` and `{ redirect }` become `createError` and `redirect`, and a function that returns one keeps a `load` (`x.load.ts`) that calls the handler |
| `getServerSideProps` | `useAsyncData(handler, input)` in the page | manual | `pages/posts/index.tsx:1` | done | the handler gets `{ params, query }` and the page calls it with `useAsyncData`; `{ notFound: true }` and `{ redirect }` become `createError` and `redirect`, and a function that returns one keeps a `load` (`x.load.ts`) that calls the handler |
| `pages/**` | `app/pages/posts/index.tsx` | same | `pages/posts/index.tsx:1` | done | – |
