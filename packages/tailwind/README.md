# @hamur/tailwind

The first-party Tailwind module for [Hamur](https://github.com/productdevbook/hamur), a full-stack web framework for Bun. It compiles Tailwind v4 with `@tailwindcss/node` and scans your sources with `@tailwindcss/oxide`, with no PostCSS, then hands the CSS to Bun's CSS bundler. It has no dependency.

## Install

```sh
bun add -d tailwindcss @tailwindcss/node @tailwindcss/oxide @hamur/tailwind
```

Add `tailwind()` to `use` in `hamur.config.ts`; it has no options:

```ts
import { defineConfig } from "hamur"
import tailwind from "@hamur/tailwind"

export default defineConfig(() => ({ use: [tailwind()] }))
```

## Docs

[Documentation](https://docs.productdevbook.com/) and the [API reference](https://docs.productdevbook.com/api-reference/tailwind). MIT license.
