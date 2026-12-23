# @hamur/adapter-vue

The Vue 3.5 adapter for [Hamur](https://github.com/productdevbook/hamur), a full-stack web framework for Bun. It renders pages and layouts from `.vue` files (server rendering returns a string) and gives you `useData`, `useHead`, `useState` and the other composables. Routing, page data, head, state and the server come from `hamur`.

One app uses one library. Set `framework: "vue"` in `hamur.config.ts`, or install only this adapter and Hamur detects it.

## Install

```sh
bun add hamur @hamur/adapter-vue vue
```

Or start from a template: `bunx hamur init my-app --framework vue`.

## Example

`app/pages/post.vue`:

```vue
<script lang="ts">
import { getPost } from "#server"
import { read } from "@hamur/adapter-vue"

export const reads = { post: read(getPost) }
</script>
<script setup lang="ts">
import { useData, useHead, useState } from "@hamur/adapter-vue"
const data = useData(reads)
const likes = useState("likes", 0)
useHead(() => ({ title: data.value.post.title }))
</script>
<template>
  <button @click="likes++">{{ data.post.title }}: {{ likes }}</button>
</template>
```

## Docs

[Documentation](https://docs.productdevbook.com/) and the [adapters page](https://docs.productdevbook.com/adapters). MIT license.
