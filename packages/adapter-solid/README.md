# @hamur/adapter-solid

The Solid 2 adapter for [Hamur](https://github.com/productdevbook/hamur), a full-stack web framework for Bun. It renders pages and layouts with Solid (server rendering streams) and gives you `useData`, `useHead`, `useState` and the other hooks; values are read through accessors. Routing, page data, head, state and the server come from `hamur`.

One app uses one library. Set `framework: "solid"` in `hamur.config.ts`, or install only this adapter and Hamur detects it.

## Install

```sh
bun add hamur @hamur/adapter-solid solid-js @solidjs/web @solidjs/babel-plugin @babel/core @babel/preset-typescript
```

Or start from a template: `bunx hamur init my-app --framework solid`.

## Example

`app/pages/post.tsx`:

```tsx
import { getPost } from "#server"
import { read, useData, useHead, useState } from "@hamur/adapter-solid"

export const reads = { post: read(getPost) }

export default function Post() {
  const data = useData(reads)
  const [likes, setLikes] = useState("likes", 0)
  useHead(() => ({ title: data().post.title }))
  return (
    <button onClick={() => setLikes(likes() + 1)}>
      {data().post.title}: {likes()}
    </button>
  )
}
```

## Docs

[Documentation](https://docs.productdevbook.com/) and the [adapters page](https://docs.productdevbook.com/adapters). MIT license.
