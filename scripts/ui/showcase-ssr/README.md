# Showcase server rendering harness

The server side of `bun scripts/ui/showcase-check.ts --ssr`, which starts and stops it. A Vite server
(middleware mode, the showcase's plugins, no WebSocket) that renders one showcase example per page
on the server and hydrates it in the browser. The site in `apps/ui-showcase` is not involved;
the examples and `examples.css` are read where they are.

```sh
node scripts/ui/showcase-ssr/server.ts [--port 5297]   # a free port when not given; prints `ready <url>`
# GET /?framework=react|vue|svelte|angular|solid&component=<File>, e.g. component=NumberField
```

- `render.ts` (loaded with `ssrLoadModule`) renders the page; the `x-ssr-messages` header carries
  what the server logged.
- `client.ts` hydrates `.host` and sets `window.showcaseHydration` (`done`, `kept`: the first
  server element is still in place, `error`).
- `examples.ts` finds the example files; `angular-root.ts` wraps an Angular example in the same
  `app-root` on both sides.
- Solid is compiled with `ssr: true` (server code for the render, hydratable code for the browser);
  its page carries `generateHydrationScript()`. `/@vite/client` is answered with a stub, because
  Solid's development build imports `injectQuery` from it and the real client would try the
  WebSocket this server does not have.

What the check fails on and how each framework's warning was proved: `docs/design/05-showcase.md`
(As built, BN-178).
