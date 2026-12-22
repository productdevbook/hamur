# `@hamur/alpine`

Alpine.js in html apps. Add it to `use` and pass its option to its call, `alpine({ entrypoint })`; `alpinejs` (`^3`) is a peer dependency you install.

@include samples/alpine/config.ts

### `default`

The module, as `defineModule({ meta: { name: "@hamur/alpine", compatibility: { frameworks: ["html"] } } })`. An app on another adapter fails the build with `Module "@hamur/alpine" supports html; this app uses react`; the module throws nothing of its own. Its setup checks its option, writes the template `alpine/entrypoint` and adds `@hamur/alpine/client` as a client app plugin, so a script-free page, which loads no client code, gets no Alpine.

### `@hamur/alpine/client`

Internal: an app never imports it, and any release may change it. The client app plugin the module adds. On `app:mounted` it imports `alpinejs`, runs the entrypoint with `Alpine` and awaits it, sets `window.Alpine` and calls `Alpine.start()` once. It calls neither `Alpine.initTree` nor `Alpine.destroyTree`: Alpine's own observer handles the page swaps of client navigations.

### `AlpineOptions`

| Key          | Type     | Default                                                                                                                 |
| ------------ | -------- | ----------------------------------------------------------------------------------------------------------------------- |
| `entrypoint` | `string` | none: a file from the app root whose default export is `(Alpine) => void \| Promise<void>`, run before `Alpine.start()` |

Load errors: `alpine.entrypoint must be a string (got 3)` and `alpine.entrypoint "./app/alpine.ts" does not exist`.

### `@hamur/alpine/diagnostics`

Internal: an app never imports it, and any release may change it. The rows of the package's diagnostic codes, `DIAGNOSTICS`, each a `DiagnosticRow` of `hamur/kit`. `hamur`'s CLI and the error pages read them.
