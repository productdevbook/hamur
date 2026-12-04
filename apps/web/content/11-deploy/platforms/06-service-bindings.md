# Service bindings

On the `cloudflare` preset one Worker can call another without a public request, through a [service binding](https://developers.cloudflare.com/workers/runtime-apis/bindings/service-bindings/). In Hamur the binding is a `createFetch` option: `createFetch({ binding: "API" })` makes a client whose `/` URLs call `env.API.fetch`.

## Declare the binding

Add the other Worker to `services` of your wrangler config:

@include samples/wrangler-service.jsonc

With a wrangler config in the app, `hamur typegen` types `env.API` as a fetcher (`services` maps to `HamurFetcher`, see [Dev bindings and typed env](/deploy/platforms/dev-bindings#typed-env)), and `hamur dev` runs it through the local bindings.

## Call it

The client takes the other app's route table as its type argument, so a literal URL has its `body` and `query` checked and its data typed:

@include samples/server/fetch-binding.ts

The type argument is the route table `hamur typegen` wrote for the other app as `HamurAppRoutes` in its `.hamur/types/fetch-routes.d.ts`; the sample spells the same table out so it stands alone. The headers that are not forwarded (`cookie` and `authorization`), the request's host, `retry`, and the errors for a missing binding or another preset are in [Call another Worker](/api-reference/server-details#call-another-worker). `binding` is an option of `createFetch` from `hamur/server` only.
