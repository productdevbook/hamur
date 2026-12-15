# multi-zones

Two Hamur apps on React that answer under one host: `front/` serves `/` and proxies `/docs/**` to `docs/`, which has `app.baseURL: "/docs/"`. The guide is [Multi-zones](../../apps/web/content/18-recipes/15-multi-zones.md).

| URL on the front app    | What                                                 |
| ----------------------- | ---------------------------------------------------- |
| `/`, `/pricing`         | the front app's pages; `Link external` to `/docs/`   |
| `/docs/`, `/docs/guide` | the docs app's pages, through the `proxy` rule       |
| `/docs/_docs/…`         | the docs app's client files                          |
| `POST /api/login`       | signs in with a session sealed by `SESSION_PASSWORD` |
| `GET /docs/api/whoami`  | the docs app reads the session the front app wrote   |

The front app reads `DOCS_ORIGIN` (default `http://127.0.0.1:3001`) when its config loads. Both apps read `SESSION_PASSWORD`, at least 32 characters, and an optional `COOKIE_DOMAIN`.

`tests/examples.slow.test.ts` builds both apps in CI, serves `docs/` and checks what the front app answers. These folders have no `package.json`, so the workspace does not install them. To run them by hand, copy each folder outside the repository, add `hamur`, `@hamur/adapter-react`, `react` and `react-dom` as dependencies, run `bun install`, then `hamur build` in each.
