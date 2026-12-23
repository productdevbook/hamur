# AI and editors

Hamur gives a coding agent and an editor the same three things: docs that match the installed version, the app's structure as data, and the errors, logs and routes of the running dev server. They come as files and one endpoint. Nothing here adds a dependency, makes a request you did not ask for, or puts code in `.output/`.

## The plugin for Claude Code and Codex

The plugin adds four skills and [the docs MCP server](#the-docs-mcp-server) to your agent:

| Skill     | Does                                                                                                                                                                  |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `migrate` | moves an app to Hamur on a branch, part by part, with the [migration guide](/migration) of its framework                                                              |
| `ask`     | answers a question about Hamur from the docs of your version and names the page; it changes no file                                                                   |
| `improve` | replaces hand-written API types and fetch calls with what Hamur gives, and removes what the old framework left; it shows the list and asks before it changes anything |
| `report`  | reports a bug of Hamur with a new small app that shows it and nothing of your project; you read the text and say yes before it is public                              |

Install it in Claude Code, then type `/hamur:migrate`:

@include samples/ai/plugin-claude.sh

Install it in Codex, then type `$hamur:migrate`:

@include samples/ai/plugin-codex.sh

## Docs for agents

Every docs page is also served as Markdown, with its code samples in place: add `.md` to the page's URL. `/llms.txt` lists every page by group with its first sentence, and `/llms-full.txt` holds them all in one file. Fetch the Markdown of the page an agent should read, and nothing else.

@include samples/ai/fetch-docs.sh

The `hamur` package carries the same Markdown for the version you installed, in `node_modules/hamur/docs/`: `docs/<path>.md` is the page `/<path>`, and `docs/index.md` is the home page. An agent should read that folder first, because the web shows the latest version. [Hamur for coding agents](/agents/hamur) is the long instructions to start from; its [module table](/agents/hamur#use-a-first-party-module-before-you-add-a-package) lists the first-party modules an agent uses before it adds a package.

## The docs MCP server

The docs answer the [Model Context Protocol](https://modelcontextprotocol.io) at `https://server.hamur.dev/api/mcp`, so an agent asks instead of fetching pages. The server needs no sign-in. It has five read-only tools:

| Tool                  | Input                                                                                          | Answers                                                                                                                    |
| --------------------- | ---------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `search_docs`         | `query`, `limit?` (1 to 20, default 8)                                                         | the best matching sections, best first, each with its page `path`, `title`, `titles`, `url` and `score`                    |
| `get_page`            | `path`                                                                                         | the page's `title` and its `markdown`, as `/<path>.md` serves it                                                           |
| `list_api`            | `symbol?`                                                                                      | where the API reference documents a symbol: `symbol`, `path`, `anchor` and `url`; no `symbol` lists them all               |
| `format_bug_report`   | `title` and the fields of the bug form: `adapter`, `preset`, `runtime`, `info`, `reproduction` | the `text` of the issue, a `link` that opens the form filled in, and in `paste` the fields that were too long for the link |
| `create_reproduction` | `files`, `framework?`, `open?`, `preview?`                                                     | the `url` of a [playground](https://play.hamur.dev) link that opens those files running                                    |

`format_bug_report` sends nothing to GitHub and stores nothing. A bug report is public, so your agent shows you the text first and leaves out everything of your project. Hamur itself never reports anything, not from `hamur dev`, `hamur build` or a running app.

`create_reproduction` sends its input to `POST https://play.hamur.dev/api/share`, which stores nothing: the link itself carries the files, so anyone who has it reads them. The body and its limits are in [the playground's `llms.txt`](https://play.hamur.dev/llms.txt). A refused body is the tool's error with the playground's message.

The [plugin](#the-plugin-for-claude-code-and-codex) sets it up. To add only the server to Claude Code:

@include samples/ai/mcp-claude.sh

Cursor reads `.cursor/mcp.json`:

@include samples/ai/mcp-cursor.json

VS Code reads `.vscode/mcp.json`:

@include samples/ai/mcp-vscode.json

An app can serve its own MCP endpoint too; that is a different thing, described in [MCP](/mcp).

## Agent files

`hamur init` writes `AGENTS.md` with the agent rules block, the text between `<!-- hamur:begin -->` and `<!-- hamur:end -->`. It names your library and adapter, tells the agent to read `node_modules/hamur/docs/agents/hamur.md` first, says where pages, layouts, their data and server code live, says to use a first-party module before it adds a package (the module table is on [Hamur for coding agents](/agents/hamur)), and gives your package manager's `typecheck` command. For one version and one library every app has the same block, and nothing outside the markers is touched.

`hamur agents` is the only writer of the block. `hamur upgrade` runs it after the install, so the block follows the version. `--check` writes nothing and exits `1` when the block is missing or differs.

@include samples/ai/agents.sh

Set `agentRules: false` to keep `AGENTS.md` as you wrote it: `hamur agents` and the step of `hamur upgrade` then leave it alone. The flags and exit codes are on the [CLI page](/cli#hamur-agents), the key in [Configuration](/configuration#hosts-links-and-more).

@include samples/ai/agent-rules-config.ts

Hamur does not write `CLAUDE.md`. An agent that reads `CLAUDE.md` and not `AGENTS.md` needs one line in it:

@include samples/ai/claude-md.txt

The package also carries a skill, `node_modules/hamur/skills/hamur/SKILL.md`, which tells an agent when to read the docs and where. Hamur writes nothing into `.claude/` or any other agent folder. For Claude Code, link the skill once:

@include samples/ai/skill-link.sh

Another agent that loads skills from a folder takes the same directory in its own folder.

## The dev MCP endpoint

While `hamur dev` runs, it answers MCP at `POST <app.baseURL>_hamur/dev/mcp`, so an agent asks the running app what went wrong. Its tools, their inputs and the rule that guards the endpoint are in [Dev server](/dev-server#the-dev-mcp-endpoint-for-coding-agents). `devServer.mcp: false` turns it off.

An agent starts the server, finds it and stops it with the dev commands. `--background` starts the server detached, waits until it serves and prints the `Local:` URL, the dev MCP URL and the log file `.hamur/dev.log`.

@include samples/ai/dev-background.sh

`status` exits `0` when the server runs and `1` when not; `logs` prints the end of `.hamur/dev.log`, which only `--background` writes; `stop` ends the server and frees its port. Every `hamur dev` keeps the **dev lock**, `.hamur/dev.lock`, a JSON file that tells another process which server runs:

@include samples/ai/dev-lock.json

`version` is `1`. `pid` and `startedAt` name the process; `identity`, the process start time the system reports, is added where it can be read, so a reused pid is not taken for the server. `url` and `port` are missing while the server starts, and `mcp` is missing with `devServer.mcp: false`. Read the `mcp` URL from the lock and register it:

@include samples/ai/dev-mcp-claude.sh

The commands are in the [CLI page](/cli#hamur-dev), and the agent rules block tells the agent to call `get_errors` after an edit.

## The routes file

`.hamur/routes.json` holds the app's routes as a file, so an editor or a script reads them without starting Hamur. `hamur typegen`, `hamur build` and `hamur dev` write it, and only when its bytes change. Files are relative to the project root. Within `version: 1` fields are only added, so ignore the ones you do not know.

@include samples/ai/routes.json

## No TypeScript plugin

Hamur ships no language-service plugin. TypeScript 7, which the react, preact, solid and html starters use, has no `tsserver` to load one into, and the editors of Vue and Svelte take a plugin only through their own configuration. What a plugin would check, the types and the build already do:

- `layout` of a page's `meta` is a union of the layout names the build found, and `middleware` takes imported functions, which go-to-definition follows. Write the object with `satisfies PageMeta`, and a wrong layout name or a middleware name is an error in every editor.

@include samples/react/admin-page.tsx

- The input of a read is typed from its handler, and a `param()` that names no param of the path is the error [HAMUR_E1500](/errors/HAMUR_E1500), printed by `hamur dev` and `hamur build`.

## The VS Code extension

The Hamur extension, id `hamur.hamur-vscode`, is its own project in the repository `productdevbook/hamur-vscode`. It has no dependency and runs the `hamur` of your app. It gives you:

- A **Hamur routes** view built from `.hamur/routes.json`: pages by path, then server routes; each node opens its file, and a page lists its reads, layout and middleware.
- The command **Hamur: Go to Handler / Page**, which moves between a page and the handlers its `reads` name.
- Snippets `hhandler`, `hmeta` and `hreads`.
- `hamur typegen` after a file under `app/pages/`, `app/layouts/` or `server/` changes, from the app's own `node_modules/.bin/hamur`. It does not run while `.hamur/dev.lock` names a live server, in an untrusted workspace, or when `hamur` is not installed.
- The dev MCP endpoint, offered to the editor's agent while the dev lock is live.

Version 0.2.0 is a `.vsix` on the GitHub release of that repository; the Marketplace listing comes later. Install the file:

@include samples/ai/vscode-install.sh
