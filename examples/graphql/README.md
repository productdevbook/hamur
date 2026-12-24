# graphql

A Hamur app on html (`@hamur/adapter-html`) with the built-in GraphQL endpoint (`server.graphql`): a schema in `server/graphql/schema.graphql`, typed resolvers, one operation of the app in `app/graphql/`, and a page whose `reads` call it with `$graphql`. The guide is [GraphQL](https://github.com/productdevbook/hamur/blob/main/apps/web/content/08.5-graphql.md). The app has no `graphql` package; Hamur parses, validates and runs the documents itself.

[Open it in the playground](https://play.hamur.dev/github/productdevbook/hamur/tree/main/examples/graphql).

| URL                          | What                                                                               |
| ---------------------------- | ---------------------------------------------------------------------------------- |
| `/`                          | the posts, read on the server with `$graphql(Posts)` and escaped with `escapeHtml` |
| `POST /api/graphql`          | the endpoint; `{ "query": "{ posts { title } }" }` answers `{ "data": ... }`       |
| `GET /api/graphql?query=...` | queries only                                                                       |

`renamePost` is a mutation that needs an `authorization` header; without one the field fails with `Sign in first`. With `maskErrors` on, an unexpected resolver error reaches the client as `Internal server error`. Depth and cost limits are set in `hamur.config.ts`; a query over a limit is refused before it runs.

## Run it

Install once at the repository root with `bun install`, then in this folder:

```sh
bun run dev      # dev server with hot reload on http://localhost:3000
bun run build    # production build into .output/
bun run preview  # serves .output/ on http://localhost:3000
```

Try a query:

```sh
curl -X POST localhost:3000/api/graphql -H 'content-type: application/json' -d '{"query":"{ posts { title author { name } } }"}'
```
