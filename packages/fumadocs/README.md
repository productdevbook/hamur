# @hamur/fumadocs

The [Fumadocs](https://fumadocs.dev) framework provider for [Hamur](https://github.com/productdevbook/hamur), a full-stack web framework for Bun. `HamurProvider` gives Fumadocs the path, params, router and `Link` of a Hamur React app. It has no dependency.

## Install

```sh
bun add @hamur/fumadocs fumadocs-core fumadocs-ui
```

Wrap Fumadocs' root provider in `app/app.tsx`:

```tsx
import { Outlet } from "@hamur/adapter-react"
import { HamurProvider } from "@hamur/fumadocs"
import { RootProvider } from "fumadocs-ui/provider/base"

export default function App() {
  return (
    <HamurProvider>
      <RootProvider>
        <Outlet />
      </RootProvider>
    </HamurProvider>
  )
}
```

## Docs

[Docs with Fumadocs](https://docs.productdevbook.com/recipes/docs-with-fumadocs) and the [API reference](https://docs.productdevbook.com/api-reference/fumadocs). MIT license.
