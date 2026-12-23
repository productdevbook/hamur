---
name: hamur
description: Use when writing or changing the code of an app that has `hamur` in its package.json: pages, layouts, reads, handlers, config, modules or deploys.
---

# Hamur

The docs for the installed version are in this package. Read them before you write code; your memory of Hamur may be of another version.

1. Read `node_modules/hamur/docs/agents/hamur.md`: the file layout, how a page gets its data, the one form for each job and the names every adapter exports.
2. Find the page of your topic in `node_modules/hamur/docs/`: one Markdown file per docs page, `docs/<path>.md` for the page `/<path>`. Search the folder, for example for a function name.
3. Before you add a package, read the section "Use a first-party module before you add a package" of `agents/hamur.md`; `bunx hamur module replaces` lists the dependencies a module replaces. For content that people edit in an admin there is `@hamur/cms` (`docs/cms.md`).
4. Online, `https://server.hamur.dev/llms.txt` lists the pages of the latest version, and the docs MCP server at `https://server.hamur.dev/api/mcp` answers `search_docs`, `get_page` and `list_api`. They may be newer than the installed version; when they differ, the installed docs are right for this app.
5. While `hamur dev` runs, `.hamur/dev.lock` has the `mcp` URL of the dev MCP endpoint. Call `get_errors` after an edit and `get_routes` or `get_page` before you guess a route.

Do not edit `.hamur/` or `.output/`; they are generated.
