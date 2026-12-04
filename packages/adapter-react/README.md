# @hamur/adapter-react

The React 19 adapter for [Hamur](https://github.com/productdevbook/hamur), a full-stack web framework for Bun. It renders pages and layouts with React (server rendering streams) and gives you `useData`, `useHead`, `useState` and the other hooks. Routing, loaders, head, state and the server come from `hamur`.

One app uses one library. Set `framework: "react"` in `hamur.config.ts`, or install only this adapter and Hamur detects it.

## Install

```sh
bun add hamur @hamur/adapter-react react react-dom
```

Or start from a template: `bunx hamur init my-app --framework react`.

## Example

`app/pages/post.tsx`:

```tsx
import { useData, useHead, useState } from "@hamur/adapter-react"

export default function Post() {
  const { title } = useData<{ title: string }>()
  const [likes, setLikes] = useState("likes", 0)
  useHead({ title })
  return (
    <button onClick={() => setLikes(likes + 1)}>
      {title}: {likes}
    </button>
  )
}
```

## Docs

[Documentation](https://docs.productdevbook.com/) and the [adapters page](https://docs.productdevbook.com/adapters). MIT license.
