# Docs with Fumadocs

Goal: a docs site with [Fumadocs](https://fumadocs.dev) on a Hamur React app: its layout and sidebar, MDX pages, search at `/api/search` and dark mode. The runnable sample is `examples/fumadocs/` ([open it in the playground](https://play.hamur.dev/github/productdevbook/hamur/tree/main/examples/fumadocs)); `@hamur/fumadocs` ([API](/api-reference/fumadocs)) connects Fumadocs to Hamur's router, and `fumadocs-ui` and `fumadocs-mdx` are dependencies of the app.

When a plain Markdown site is enough: `@hamur/content` renders `content/` pages with no UI kit ([Content](/content)). Reach for Fumadocs when you want its sidebar, table of contents, search dialog and MDX components.

1. Install the packages. Tailwind v4 goes through the PostCSS pass of `@hamur/css` ([Styling](/styling#tailwind-v4)); Fumadocs' styles use its utilities.

```sh
bun add @hamur/fumadocs @hamur/css fumadocs-core fumadocs-mdx fumadocs-ui
bun add -d tailwindcss @tailwindcss/postcss postcss @types/mdx
```

2. Configure the build. `fumadocs-mdx`'s Bun plugin turns `.mdx` files into modules, and `css({ postcss })` runs Tailwind. Modules and plugins are imported, never named as strings:

@include examples/fumadocs/hamur.config.ts

Use `fumadocs-mdx` 15.6.5 or later: its Bun plugin works under `hamur build` as published, and the app needs no patch.

3. Import the Fumadocs styles after Tailwind, in a stylesheet the app root imports:

@include examples/fumadocs/app/app.css

4. Wrap Fumadocs' root provider in `HamurProvider` in the app root, which imports `app.css`, so its styles are linked on every page. `HamurProvider` gives Fumadocs the path, params, router and `Link` of the page on screen, so the sidebar marks the current page and a click on a sidebar item is a client navigation, not a document request. `RootProvider` adds the search dialog and the dark mode switch:

@include examples/fumadocs/app/app.tsx

5. Declare the docs and the loader. `defineDocs` reads `content/docs/`; `loader` turns it into a page tree and URLs under `/docs`:

@include examples/fumadocs/app/lib/source.ts

6. Serve the page tree and search from handlers. `getPage` is called from the page's [`reads`](/api-reference/app#reads), so the tree is in the page payload; `searchDocs` is a raw handler at `/api/search`, where Fumadocs' search dialog asks:

@include examples/fumadocs/server/docs.ts

7. Render the page. Its `read` fetches the tree for the slug, and the page renders `DocsLayout` and `DocsPage` with the compiled MDX body:

@include examples/fumadocs/app/pages/docs/[[...slug]].tsx

A missing slug throws a 404 from the handler. Dark mode needs nothing more: `RootProvider` sets it up and the layout shows the switch.

The test `tests/browser/fumadocs.test.ts` renders a docs page with the sidebar and checks that a click on another item moves the active mark without a document request.

A larger app: [the Fumadocs docs on Hamur](https://fumadocs.hamur.dev) are a copy of the official site (not the official one, and not indexed); its code is linked in the [showcase](https://showcase.hamur.dev).

See also: [Styling](/styling), [Routing](/routing), [Handlers](/handlers), [`@hamur/fumadocs`](/api-reference/fumadocs).
