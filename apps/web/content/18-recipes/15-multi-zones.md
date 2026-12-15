# Multi-zones

Goal: two Hamur apps, built and deployed on their own, answer under one host: `/` is the front app and `/docs/` is the docs app. Next.js calls these multi-zones. The runnable sample is `examples/recipes/multi-zones/`, a `front/` and a `docs/` app.

1. Give the second app its own base and its own asset folder. Every route, link and file of that app lives below `app.baseURL`; `app.buildAssetsDir` names the folder of its built client files. Give each app its own, because with `app.cdnURL` the files are at `<cdnURL><buildAssetsDir>` and two apps on one CDN would write the same paths:

@include samples/recipes/multi-zones-docs-config.ts

2. In the front app, send `/docs/**` to the second app with a `proxy` route rule, and give the front its own asset folder. The `**` of the target is what the key matched, so `/docs/guide?x=1` goes to `/docs/guide?x=1` of the upstream, and so do the docs app's files below `/docs/_docs/`. The target is read when the config loads; the sample takes it from `DOCS_ORIGIN`:

@include samples/recipes/multi-zones-front-config.ts

The upstream sees its own `host`, hop-by-hop headers are dropped, a redirect is passed on rather than followed, and an upstream that cannot be reached answers 502 ([Proxy](/deploy#proxy)). The `static` preset drops `proxy` rules, so the front app needs a server preset. The request's `cookie` and `authorization` headers go to the upstream, so proxy only to an app you run.

3. Link across the zones with `external`. A `Link` with `external` is a plain `<a rel="external">`: the navigator never takes its click and never prefetches it, so the browser makes a document request that the front app proxies. A plain `Link` is a client navigation inside its own app, and the front app has no page at `/docs/`. Inside the docs app, a `Link` target is an app path that gets `app.baseURL` in front, so a link back to the front app is a plain anchor with `rel="external"`:

@include samples/recipes/react/ZonesLinks.tsx

4. Share the session. Both apps seal the cookie with the same `password` and use the same cookie name, so either one reads what the other wrote. Behind one host the browser sends the cookie to both zones already, and the front forwards it. Set `cookie.domain` as well when a zone is also reached on a name of its own, such as `docs.example.com`; the name is then `hamur-session` in both, since a `__Host-` cookie never has a domain ([Sessions](/sessions-and-security#sessions)). Give both apps the same `SESSION_PASSWORD`, at least 32 characters, and the same `COOKIE_DOMAIN`:

@include samples/recipes/multi-zones-session.ts

5. Build and run each app. `DOCS_ORIGIN` is where the front app finds the docs app:

```sh
cd docs && hamur build && PORT=3001 SESSION_PASSWORD=... bun .output/server/index.mjs
cd front && DOCS_ORIGIN=http://127.0.0.1:3001 hamur build && PORT=3000 SESSION_PASSWORD=... bun .output/server/index.mjs
```

`POST /api/login` on the front app signs in, and `GET /docs/api/whoami` then answers `{ "user": "ada" }` from the docs app. `tests/examples.slow.test.ts` runs this and checks that the front app proxies `/docs/` pages, their files and the cookie.

Each zone is its own document, so the two never share a page's state: a navigation from one to the other is a full load, and a payload, a store or a loaded route of one zone is not in the other.

See also: [Route rules](/route-rules), [Navigation](/navigation), [Sessions and security](/sessions-and-security), [Configuration](/configuration).
