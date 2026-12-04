# A custom data composable

Goal: a `useFetch` of your own that always talks to one API, with its base URL and headers set once. In Nuxt this is `useFetch` wrapped in a composable, or `createUseFetch`.

1. Make the function with `createUseFetch(defaults)` from your adapter. `defaults` is an options object, or a function that gets the call's options and returns the ones to use. It is the same name in all six adapters.

@include samples/recipes/react/use-api.ts

2. Use it as `useFetch`. A call's own option wins over a default, `headers` merge by name and `query` by key, and the key of the entry is still made from the URL, so the server render and the browser share one fetch:

@include samples/recipes/react/Todos.tsx

For a call to a handler of your own app, prefer `useAsyncData(handler, input)`: the types come from the handler. `createUseAsyncData(defaults)` does for `useAsyncData` what this does for `useFetch`. A function made by `createUseFetch` does not check `body` and `query` against your routes, because the defaults may change what a call sends.

See also: [Data](/data), [Adapters reference](/api-reference/adapters#createusefetch-createuseasyncdata-uselazyfetch-uselazyasyncdata).
