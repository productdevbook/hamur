# @hamur/adapter-html

The plain HTML adapter for [Hamur](https://github.com/productdevbook/hamur), a full-stack web framework for Bun. A page is a function that returns a string; there is no client library. It gives you `useData`, `useHead`, `useState` and the other hooks. Routing, page data, head, state and the server come from `hamur`.

One app uses one library. Set `framework: "html"` in `hamur.config.ts`, or install only this adapter and Hamur detects it.

## Install

```sh
bun add hamur @hamur/adapter-html
```

Or start from a template: `bunx hamur init my-app --framework html`.

## Example

`app/pages/index.ts`. Escape every value you put in the string:

```ts
import { useHead, useRoute } from "@hamur/adapter-html"

const escape = (value: unknown) => String(value).replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`)

export default function Home(): string {
  useHead({ title: "Home" })
  return `<h1>Route: ${escape(useRoute().path)}</h1>`
}
```

## Docs

[Documentation](https://docs.productdevbook.com/) and the [adapters page](https://docs.productdevbook.com/adapters). MIT license.
