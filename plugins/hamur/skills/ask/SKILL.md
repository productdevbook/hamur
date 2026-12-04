---
name: ask
description: Answer a question about Hamur, the full-stack web framework (npm package `hamur`), from its docs. Use when the user asks how something works in Hamur, whether Hamur can do something, or what a Hamur error means, and wants an answer and no code change.
---

# Answer a question about Hamur

Change no file and install nothing. Answer from what you read now, not from memory: Hamur changes between versions.

1. **The installed docs.** `node_modules/hamur/docs/` holds one Markdown file for each docs page of the app's version; in a monorepo look in the parent folders too. `node_modules/hamur/package.json` has the version. Search the folder for the words and function names of the question, then read the whole section you found. Start with `docs/agents/hamur.md` when the question is broad.
2. **The docs server**, when there is no installed copy or it has no answer: `search_docs`, then `get_page`, of the MCP server `hamur-docs`. If it does not answer, read `https://server.hamur.dev/llms.txt` and add `.md` to the URL of a page. These are the docs of the latest version.
3. **The source**, when the docs do not say: `node_modules/hamur/src/`. Say that the answer comes from the code.

An error code `HAMUR_E…` or `HAMUR_W…` has its own page, `https://server.hamur.dev/errors/<code>`.

When the question is about this app ("why is my page not cached?"), read the app's code and `hamur.config.ts` too.

## The answer

- The answer first, then the shortest code that shows it, in the app's UI library.
- Name the page it comes from: `docs/<path>.md` is `https://server.hamur.dev/<path>`.
- If the answer is only in the docs of a newer version than the installed one, say both versions.
- If you found nothing, say so and name what you searched. Never invent an option, a function or a flag.
