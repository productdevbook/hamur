# @hamur/og-image

The first-party Open Graph image module for [Hamur](https://github.com/productdevbook/hamur), a full-stack web framework for Bun. A page calls `defineOgImage`, and the module writes its `og:image` and `twitter:image` tags for an image drawn from an HTML template in `app/og/`. It has no dependency.

## Install

```sh
bun add @hamur/og-image
```

Add it to `modules` in `hamur.config.ts` and set the `ogImage` key:

```ts
import { defineConfig } from "hamur"
import ogImage from "@hamur/og-image"

export default defineConfig({
  modules: [ogImage],
  site: { url: "https://example.com", name: "Acme" },
})
```

```ts
// app/pages/blog/[slug].tsx
import { defineOgImage } from "@hamur/og-image/react";

export default function Post() {
  defineOgImage({ props: { title: "Hello" } });
  return <h1>Hello</h1>;
}
```

## Docs

[Documentation](https://docs.productdevbook.com/) and the [API reference](https://docs.productdevbook.com/api-reference/og-image). MIT license.
