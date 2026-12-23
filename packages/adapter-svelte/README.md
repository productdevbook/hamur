# @hamur/adapter-svelte

The Svelte 5 adapter for [Hamur](https://github.com/productdevbook/hamur), a full-stack web framework for Bun. It renders pages and layouts from `.svelte` files (server rendering returns a string) and gives you `useData`, `useHead`, `useState` and the other functions. Routing, page data, head, state and the server come from `hamur`.

One app uses one library. Set `framework: "svelte"` in `hamur.config.ts`, or install only this adapter and Hamur detects it.

## Install

```sh
bun add hamur @hamur/adapter-svelte svelte
```

Or start from a template: `bunx hamur init my-app --framework svelte`.

## Example

`app/pages/post.svelte`:

```svelte
<script module lang="ts">
  import { getPost } from "#server"
  import { read } from "@hamur/adapter-svelte"

  export const reads = { post: read(getPost) }
</script>

<script lang="ts">
  import { useData, useHead, useState } from "@hamur/adapter-svelte"
  const data = useData(reads)
  const likes = useState("likes", 0)
  useHead(() => ({ title: data.value.post.title }))
</script>

<button onclick={() => likes.value++}>{data.value.post.title}: {likes.value}</button>
```

## Docs

[Documentation](https://docs.productdevbook.com/) and the [adapters page](https://docs.productdevbook.com/adapters). MIT license.
