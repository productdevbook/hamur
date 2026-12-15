# multi-tenant

One Hamur app on React that serves several domains from one build. `site.tenants` in `hamur.config.ts` lists `acme.test` and `globex.test`; `server/tenant.ts` rewrites each request to `/tenants/<host>/…`. The guide is [Multi-tenant](../../apps/web/content/18-recipes/16-multi-tenant.md).

| Host and path                | What                                                                                      |
| ---------------------------- | ----------------------------------------------------------------------------------------- |
| `acme.test/`, `globex.test/` | `tenants/[tenant]/index`, with the tenant's name and canonical URL from `useSiteConfig()` |
| `acme.test/about`            | `tenants/[tenant]/about`                                                                  |
| any other host               | the base `site`, `Example`                                                                |

`tests/examples.slow.test.ts` builds the app in CI and requests each host. This folder has no `package.json`, so the workspace does not install it. To run it by hand, copy it outside the repository, add `hamur`, `@hamur/adapter-react`, `react` and `react-dom` as dependencies, run `bun install`, `hamur build`, then `curl -H 'host: acme.test' http://127.0.0.1:3000/` against `bun .output/server/index.mjs`.
