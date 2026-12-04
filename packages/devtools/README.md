# @hamur/devtools

The devtools of [Hamur](https://docs.productdevbook.com/), a full-stack web framework for Bun: a toolbar on every page of `hamur dev` and a panel at `/_hamur/devtools/`, written with plain DOM and custom elements, so it looks and works the same with every UI library. It adds nothing to a build and has no dependency.

## Install

```sh
bun add -d @hamur/devtools
```

Add it to `modules` in `hamur.config.ts`:

```ts
import { defineConfig } from "hamur"
import devtools from "@hamur/devtools"

export default defineConfig({
  modules: [devtools],
  devtools: { shortcut: "shift+alt+d", placement: "bottom-center" },
})
```

## Docs

[Documentation](https://docs.productdevbook.com/) and the [API reference](https://docs.productdevbook.com/api-reference/devtools). MIT license.
