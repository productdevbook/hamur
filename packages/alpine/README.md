# @hamur/alpine

[Alpine.js](https://alpinejs.dev/) for [Hamur](https://github.com/productdevbook/hamur) apps on the html adapter: it starts Alpine once after the page hydrates and leaves client navigations to Alpine's own observer. It has no dependency; `alpinejs` is a peer.

## Install

```sh
bun add @hamur/alpine alpinejs
```

Add it to `modules` in `hamur.config.ts`:

```ts
import { defineConfig } from "hamur"
import alpine from "@hamur/alpine"

export default defineConfig({
  framework: "html",
  modules: [alpine],
  alpine: { entrypoint: "./app/alpine.ts" },
})
```

## Docs

[Documentation](https://docs.productdevbook.com/) and the [API reference](https://docs.productdevbook.com/api-reference/alpine). MIT license.
