# Vectorize

A Vectorize index finds the stored vectors nearest to a query vector. With Workers AI making the embeddings, a search route is two calls: embed the query with `env.AI.run`, then `env.VECTORIZE.query`. Declare both bindings:

@include samples/wrangler-ai.jsonc

The index (`index_name`) must exist in your account and match the dimensions and metric of the embedding model; create it with Wrangler before you deploy. The typed env gives `env.VECTORIZE` the interface `HamurVectorize` (`query`, `queryById`, `insert`, `upsert`, `deleteByIds`, `getByIds`, `describe`) with loose options and results. The handler states the parts it reads:

@include samples/server/cloudflare-vectorize.ts

- `query(vector, { topK, returnMetadata })` answers `{ matches, count }`, each match with its `id`, `score` and, with `returnMetadata: "all"`, its `metadata`.
- The embedding model of the query must be the one that embedded the stored vectors. The sample uses `@cf/baai/bge-base-en-v1.5`, whose `{ text: string[] }` input answers `{ data: number[][] }`, one vector per text.
- As with Workers AI, the bindings are local-only under `hamur dev`; the handler answers 501 when they are missing.
