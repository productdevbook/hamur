# Migration report: Next.js

`hamur migrate next` read 25 files: 32 uses, 14 same, 15 manual, 3 none. `--write` rewrites 21 of them.

| Source | Hamur | Status | Where | Rewrite | Note |
|---|---|---|---|---|---|
| `app/**/page.*` | `app/pages/(marketing)/about.tsx` | same | `app/(marketing)/about/page.tsx:1` | done | – |
| `app/**/page.*` | `app/pages/account.jsx` | same | `app/account/page.jsx:1` | done | – |
| `app/**/route.*` | `defineHandler({ route, raw: true })` | manual | `app/api/hello/route.ts:1` | no | each exported method becomes a handler with that `method`, exported from `server/index.ts` |
| `app/**/page.*` | `app/pages/blog/[slug].tsx` | same | `app/blog/[slug]/page.tsx:1` | done | – |
| `notFound` | `notFound` (`hamur/app`) | same | `app/blog/[slug]/page.tsx:1` | done | – |
| `async default` | `reads` in the page | manual | `app/pages/blog/[slug].tsx:5` | no | move the data read into a `GET` handler in `server/`, name it in `export const reads` of the page or layout and take its data from `useData(reads)`; a `notFound()` or `redirect()` that depends on the data is thrown in the handler and decides the response |
| `app/**/layout.*` | `app/pages/blog.tsx` | manual | `app/blog/layout.tsx:1` | no | a folder's layout is its parent page, which renders `Outlet`; the folder's own page is then its `index` |
| `app/**/loading.*` | `app/pages/blog/_pending.tsx` | same | `app/blog/loading.tsx:1` | done | – |
| `app/**/page.*` | `app/pages/blog/index.tsx` | same | `app/blog/page.tsx:1` | done | – |
| `next/link` | `Link` (`@hamur/adapter-react`) | same | `app/blog/post-link.tsx:1` | done | – |
| `"use client"` | – | none | `app/error.tsx:1` | done | remove it; every component renders on the server and hydrates in the browser |
| `app/error.*` | `app/pages/_error.tsx` | manual | `app/error.tsx:1` | done | the route boundary of the folder; `reset` and `retry` are `clearError()` |
| `"use client"` | – | none | `app/global-error.tsx:1` | done | remove it; every component renders on the server and hydrates in the browser |
| `app/global-error.*` | `app/error.tsx` | manual | `app/global-error.tsx:1` | done | the app error page; Hamur writes `<html>` and `<body>`, and `reset` and `retry` are `clearError()` |
| `app/layout.*` | `app/layouts/default.tsx` | manual | `app/layout.tsx:1` | no | Hamur writes `<html>` and `<body>`; the layout renders what was inside `<body>` |
| `metadata` | `useHead` (`@hamur/adapter-react`) | manual | `app/layout.tsx:4` | no | a static `metadata` is `useHead` in the page; a root layout's is `app.head`, and `useSeoMeta` writes Open Graph and Twitter tags |
| `app/not-found.*` | `app/pages/_not-found.tsx` | same | `app/not-found.tsx:1` | done | – |
| `next/link` | `Link` (`@hamur/adapter-react`) | same | `app/not-found.tsx:1` | done | – |
| `app/page.*` | `app/pages/index.tsx` | same | `app/page.tsx:1` | done | – |
| `next/link` | `Link` (`@hamur/adapter-react`) | same | `app/page.tsx:1` | done | – |
| `app/**/page.*` | `app/pages/photos/@modal/index.tsx` | manual | `app/photos/@modal/page.tsx:1` | no | a parallel or intercepting route is a slot of its parent page; move it by hand |
| `app/template.*` | `app/pages/_template.tsx` | same | `app/template.tsx:1` | done | – |
| `"use client"` | – | none | `components/nav.tsx:1` | done | remove it; every component renders on the server and hydrates in the browser |
| `next/link` | `Link` (`@hamur/adapter-react`) | same | `components/nav.tsx:3` | done | – |
| `useLinkStatus` | `useLinkStatus` (`@hamur/adapter-react`) | same | `components/nav.tsx:3` | done | – |
| `usePathname` | `useRoute` (`@hamur/adapter-react`) | manual | `components/nav.tsx:1` | no | `useRoute().path` |
| `useRouter` | `useRouter` (`@hamur/adapter-react`) | manual | `components/nav.tsx:4` | done | `push` and `replace` take a path; `refresh()` re-reads the page's data |
| `"use server"` | `defineHandler` (`hamur/server`) | manual | `lib/actions.ts:1` | no | there is no directive; a handler is an export of `server/index.ts`, and a form posts to it with `Form action={fn}` |
| `redirect` | `redirect` (`hamur/app`) | manual | `lib/session.ts:1` | done | thrown in a handler or route middleware, not in a component; 302 where Next answers 307, unless you give the status; another origin needs `{ external: true }` |
| `next.config.*` | `hamur.config.ts` | manual | `next.config.ts:1` | no | with `defineConfig` of `hamur` and `framework: "react"`; each key has a row of its own |
| `reactStrictMode` | `react.strictMode` | manual | `next.config.ts:1` | no | `true` when it is not set |
| `next` | `hamur`, `@hamur/adapter-react` | manual | `package.json:6` | no | `bun remove next`, then `bun add hamur @hamur/adapter-react` |
