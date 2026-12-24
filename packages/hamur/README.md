# hamur

Hamur is a full-stack web framework for Bun: file-based pages, server loaders, a `server/` directory for APIs, deploy presets and modules. It is ESM only, has zero runtime dependencies, and runs one core for React, Vue, Preact, Svelte, Solid, Angular, Qwik and plain HTML through adapters (`@hamur/adapter-<library>`). Output runs on Bun, Node, Cloudflare Workers, Vercel, Netlify and static hosts.

## Install

Create an app (pick one of `react`, `vue`, `preact`, `svelte`, `solid`, `html`):

```sh
bunx hamur init my-app --framework react
cd my-app && bun install && bun run dev
```

Or add it to an existing project next to an adapter:

```sh
bun add hamur @hamur/adapter-react react react-dom
```

## Example

A handler with a route, exported from `server/index.ts`:

```ts
import { createError, defineHandler, getRouterParam } from "hamur/server"

const posts = new Map([["hello", { title: "Hello", body: "First post" }]])

export const getPost = defineHandler({
  route: "/api/posts/:slug",
  method: "GET",
  raw: true,
  handler(_, { event }) {
    const post = posts.get(getRouterParam(event, "slug") as string)
    if (!post) throw createError({ status: 404, message: "Post not found" })
    return post
  },
})
```

Commands: `hamur dev`, `hamur build`, `hamur generate`, `hamur preview`, `hamur typegen`, `hamur info`.

## Docs

[Documentation](https://docs.productdevbook.com/) and the [getting started page](https://docs.productdevbook.com/getting-started). MIT license.
