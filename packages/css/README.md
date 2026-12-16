# @hamur/css

The first-party CSS module for [Hamur](https://github.com/productdevbook/hamur), a full-stack web framework for Bun. It compiles `.scss`, `.sass`, `.less` and `.styl` files, and the matching style blocks of Vue and Svelte components, with the app's own `sass` or `sass-embedded`, `less` or `stylus`, then hands the CSS to Bun's CSS bundler. It has no dependency.

## Install

```sh
bun add @hamur/css sass   # or less, or stylus
```

Add `css()` to `use` in `hamur.config.ts`; its options are the compilers, `css({ sass, less, stylus, postcss })`:

```ts
import { defineConfig } from "hamur"
import css from "@hamur/css"

export default defineConfig(() => ({
  use: [css({ sass: { additionalData: '@use "#app/styles/vars" as *;', loadPaths: ["styles"] } })],
}))
```

## Docs

[Documentation](https://docs.productdevbook.com/) and the [API reference](https://docs.productdevbook.com/api-reference/css). MIT license.
