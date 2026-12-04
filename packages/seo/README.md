# @hamur/seo

The first-party SEO module for [Hamur](https://github.com/productdevbook/hamur), a full-stack web framework for Bun. It serves `/robots.txt` from the `seo.robots` config and the route rules marked `noindex`, `/sitemap.xml` from the route table and the prerender list, and answers `Disallow: /` on any deploy whose `site.indexable` is false. It has no dependency.

## Install

```sh
bun add @hamur/seo
```

Add it to `modules` in `hamur.config.ts` and set the `seo` key:

```ts
import { defineConfig } from "hamur"
import seo from "@hamur/seo"

export default defineConfig({
  modules: [seo],
  site: { url: "https://example.com" },
  seo: { robots: { groups: [{ userAgent: "*", disallow: ["/drafts/"] }], blockAiBots: true } },
  routeRules: { "/admin/**": { noindex: true } },
})
```

## Docs

[Documentation](https://docs.productdevbook.com/) and the [API reference](https://docs.productdevbook.com/api-reference/seo). MIT license.
