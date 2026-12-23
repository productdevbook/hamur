# @hamur/adapter-react

The React 19 adapter for [Hamur](https://github.com/productdevbook/hamur), a full-stack web framework for Bun. It renders pages and layouts with React (server rendering streams) and gives you `useData`, `useHead`, `useState` and the other hooks. Routing, page data, head, state and the server come from `hamur`.

One app uses one library. Set `framework: "react"` in `hamur.config.ts`, or install only this adapter and Hamur detects it.

## Install

```sh
bun add hamur @hamur/adapter-react react react-dom
```

Or start from a template: `bunx hamur init my-app --framework react`.

## Example

`app/pages/post.tsx`:

```tsx
import { getPost } from "#server"
import { read, useData, useHead, useState } from "@hamur/adapter-react"

export const reads = { post: read(getPost) }

export default function Post() {
  const { post } = useData(reads)
  const [likes, setLikes] = useState("likes", 0)
  useHead({ title: post.title })
  return (
    <button onClick={() => setLikes(likes + 1)}>
      {post.title}: {likes}
    </button>
  )
}
```

## Docs

[Documentation](https://docs.productdevbook.com/) and the [adapters page](https://docs.productdevbook.com/adapters). MIT license.
