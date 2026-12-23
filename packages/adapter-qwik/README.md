# @hamur/adapter-qwik

The Qwik 2 adapter for [Hamur](https://github.com/productdevbook/hamur), a full-stack web framework for Bun. Pages, layouts and the error page are `component$`s in `.tsx` or `.jsx` files, compiled with Qwik's own optimizer inside Hamur's build; the browser resumes from the server's HTML, so no component runs on load. Routing, page data, head, state and the server come from `hamur`, not from Qwik Router.

One app uses one library. Set `framework: "qwik"` in `hamur.config.ts`.

## Install

```sh
bun add hamur @hamur/adapter-qwik @qwik.dev/core@2.0.0-rc.6
```

While Qwik 2 is a release candidate the adapter supports one candidate exactly, `2.0.0-rc.6`. Qwik 1 (`@builder.io/qwik`) is not supported: move the components with `bunx @qwik.dev/core@2.0.0-rc.6 migrate-v2` first.

## Docs

[Documentation](https://docs.productdevbook.com/) and the [adapters page](https://docs.productdevbook.com/adapters). MIT license.
