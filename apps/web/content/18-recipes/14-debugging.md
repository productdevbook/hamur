# Debugging

Goal: stop on a line of server code, see why a page differs between server and browser, and see what the build did.

1. Attach a debugger to the server. `hamur dev --inspect` starts each server process of the dev server with Bun's inspector, so a breakpoint in a loader, handler, middleware or plugin stops a request. The address is printed after `Local:` and is always `ws://127.0.0.1:9229/hamur`; VS Code attaches to it.
2. Read the report of a hydration mismatch. The terminal prints `[hamur] hydration mismatch in <component> at <path>` with the route, and the page shows a panel with the server's and the client's markup. `devServer.hydrationMismatch` is `"overlay"` by default, `"console"` for the lines alone and `false` for none.
3. Ask the build what it did. `debug` prints a line per build hook, per template written and per module that changed an option; `--debug` on a command also prints stacks and writes each of the build's virtual modules to the file its imports resolve from, `<buildDir>/virtual/client/` or `<buildDir>/virtual/server/` (`.hamur/virtual/…` by default), or `node_modules/.hamur/virtual/…` when the build directory lies outside the root:

@include samples/recipes/debugging-config.ts

4. These commands cover the rest. `hamur routes` prints the route table with the file of each route, `hamur info --markdown` prints versions and paths for an issue, `hamur generate --debug-prerender` stops at the first page that fails to prerender with its path and mapped stack, and `hamur build --debug` explains a failing build:

@include samples/recipes/debugging.sh

The browser side is debugged with the browser's own tools: `hamur dev` serves the client bundle with source maps, and a production client bundle has none unless `build.sourcemap` sets `client` ([Build output](/build-output#buildsourcemap)).

See also: [Debugging](/debugging), [Dev server](/dev-server), [Devtools](/devtools), [CLI](/cli).
