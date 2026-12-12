# @hamur/ui-mcp

An MCP server over stdio for the docs data (BN-263).

## Install

```sh
npx @hamur/ui-mcp
```

The package bundles the server and the docs data, so it has no dependencies. Client config:
`{ "command": "npx", "args": ["-y", "@hamur/ui-mcp"] }`.

It reads `scripts/ui/reports/docs/index.json` and `scripts/ui/reports/docs/<id>.json` (`bun scripts/ui/docs/gen.ts`) and the
pages' Markdown in `apps/ui-showcase/src/content/`.

## Tools

- `list_components`: the rows of `index.json` (id, name, part and prop counts, the frameworks that
  port it and those that do not yet, open differences).
- `get_component(id, framework)`: `framework` is `react`, `vue`, `svelte`, `angular`, `solid` or
  `web`. Returns up to three text blocks: the component's page Markdown, the framework's page
  Markdown, and the component's JSON narrowed to that framework (each prop's name and channel there,
  the framework's own parts and props, the differences that start with `<framework>:`). An unknown
  id is an error that lists the known ids.

## Run

```sh
bun packages/ui-mcp/src/bin.ts                   # from the repo, reading scripts/ui/reports/docs and the content folder
bun packages/ui-mcp/scripts/smoke.ts             # lists the tools and calls each once over stdio
bun packages/ui-mcp/scripts/smoke.ts node packages/ui-mcp/dist/bin.js
cd packages/ui-mcp && bun run build              # dist/: bin.js (SDK bundled), data/, package.json
cd dist && npm pack                           # the tarball `npx` starts from
```

Client config, from a packed tarball: `{ "command": "npx", "args": ["-y", "./hamur-ui-mcp-0.3.0.tgz"] }`
(from npm, `npx @hamur/ui-mcp`). `HAMUR_MCP_DATA=<dir>` points at a folder with `docs/` and
`content/` instead of the bundled data.

## Built with

`@modelcontextprotocol/sdk` 1.32.2 (npm `latest` on 2026-12-08), its low-level `Server` and
`StdioServerTransport`; the tool schemas are plain JSON Schema, so the package has no `zod` of its
own. Tests: `bun test test/server.test.ts` (in-memory client against the server, and the narrowing
on a fixture).
