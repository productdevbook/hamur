# @hamur/image

The first-party image module for [Hamur](https://github.com/productdevbook/hamur), a full-stack web framework for Bun. It builds image URLs the same way on the server and in the browser: `getImage(src, modifiers)` and `getSizes(src, { sizes })` read the `image` config and give one URL, or a `srcset` and `sizes`, per width. It has no dependency.

## Install

```sh
bun add @hamur/image
```

Add it to `modules` in `hamur.config.ts` and set the `image` key:

```ts
import { defineConfig } from "hamur"
import image from "@hamur/image"

export default defineConfig({
  modules: [image],
  image: { format: ["webp"], quality: 75, domains: ["images.example.com"] },
})
```

## Docs

[Documentation](https://docs.productdevbook.com/) and the [API reference](https://docs.productdevbook.com/api-reference/image). MIT license.
