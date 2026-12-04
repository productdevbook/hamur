# @hamur/adapter-solid

The Solid 2 adapter for [Hamur](https://github.com/productdevbook/hamur), a full-stack web framework for Bun. It renders pages and layouts with Solid (server rendering streams) and gives you `useData`, `useHead`, `useState` and the other hooks; values are read through accessors. Routing, loaders, head, state and the server come from `hamur`.

One app uses one library. Set `framework: "solid"` in `hamur.config.ts`, or install only this adapter and Hamur detects it.

## Install

```sh
bun add hamur @hamur/adapter-solid solid-js @solidjs/web @solidjs/babel-plugin @babel/core @babel/preset-typescript
```

Or start from a template: `bunx hamur init my-app --framework solid`.

## Example

`app/pages/post.tsx`:

```tsx
import { useData, useHead, useState } from "@hamur/adapter-solid"

export default function Post() {
  const data = useData<{ title: string }>()
  const [likes, setLikes] = useState("likes", 0)
  useHead(() => ({ title: data().title }))
  return (
    <button onClick={() => setLikes(likes() + 1)}>
      {data().title}: {likes()}
    </button>
  )
}
```

## Docs

[Documentation](https://docs.productdevbook.com/) and the [adapters page](https://docs.productdevbook.com/adapters). MIT license.
