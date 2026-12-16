# @hamur/vite-compat

Runs the Rollup-hook part of Vite plugins (`resolveId`, `load`, `transform`, `config`, `configResolved`, `buildStart`, `buildEnd`, `closeBundle`) inside [Hamur](https://github.com/productdevbook/hamur)'s build and `hamur dev`. It has no dependency and does not import `vite`.

## Install

```sh
bun add @hamur/vite-compat
```

Wrap the plugin with `fromVite`, which returns a use, in `hamur.config.ts`:

```ts
import { defineConfig } from "hamur"
import { fromVite } from "@hamur/vite-compat"
import svgr from "vite-plugin-svgr"

export default defineConfig(() => ({ use: [fromVite(svgr())] }))
```

## Docs

[Documentation](https://docs.productdevbook.com/) and the [API reference](https://docs.productdevbook.com/api-reference/vite-compat). MIT license.
