# content-i18n

`@hamur/content` with `@hamur/i18n` on html (`@hamur/adapter-html`): one collection per locale, a `prefix` per locale, and a helper that falls back to the default locale's page.

| URL                     | What                                                                                                |
| ----------------------- | --------------------------------------------------------------------------------------------------- |
| `/`, `/about`, `/guide` | the English pages, from `content/en/`, collection `docsEn`, `prefix: "/"`                           |
| `/fr`, `/fr/about`      | the French pages, from `content/fr/`, collection `docsFr`, `prefix: "/fr"`                          |
| `/fr/guide`             | `content/fr/guide.md` does not exist, so the page is `content/en/guide.md` under a notice in French |
| `/fr/nope`, `/nope`     | 404: neither locale has the page                                                                    |

`content.config.ts` declares the two collections. `app/utils/localized-collection.ts` holds `localizedCollection("docs", locale)`: its `page(routePath)` strips the locale's URL prefix, reads the locale's collection at the path it has there, and then the default locale's collection. `app/pages/[[...slug]].ts` is the one page; `@hamur/i18n` copies it to `/fr/...`.

## Run it

Install once at the repository root with `bun install`, then in this folder:

```sh
bun run dev      # dev server with hot reload on http://localhost:3000
bun run build    # production build into .output/
bun run preview  # serves .output/ on http://localhost:3000
```

Add a French page by adding `content/fr/guide.md`; `/fr/guide` then shows it, and the notice goes away.
