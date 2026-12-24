import { mkdir, writeFile } from "node:fs/promises"
import { dirname, join } from "node:path"

export const PARTS = 16
export const PAGES = 24
/** The error page names the first so many parts too, so they are loaded before every page. */
export const STARTED = 10

const mark = (name: string) => `(globalThis.__order ??= []).push(${JSON.stringify(name)});\n`
const uses = (page: number) => [...new Set([page % PARTS, (page * 3 + 1) % PARTS, (page * 7 + 5) % PARTS])]
const named = (parts: readonly number[], from: string) =>
  parts.map((part) => `import { part${part} } from "${from}/part${part}.js";\n`).join("")

/** The root of `writeManyPages`, with `before` ahead of its other imports and `body` after them. */
export const appOf = (before = "", body = ""): string => `import "./root.css";
${before}
import { Link } from "@hamur/adapter-react";
${named(
  Array.from({ length: PARTS }, (_, part) => part),
  "./parts",
)}${body}
${mark("root")}
export default function App({ children }) {
  return <div><p id="parts">{[${Array.from({ length: PARTS }, (_, part) => `part${part}()`)}].join(" ")}</p><nav><Link to="/">home</Link> <Link to="/p1">one</Link> <Link to="/p2">two</Link></nav>{children}</div>;
}
`

/** The error page of `writeManyPages`, which names the first `STARTED` parts, with `before` ahead of them and `body` after them. */
export const errorPageOf = (before = "", body = ""): string => `${before}
${named(
  Array.from({ length: STARTED }, (_, part) => part),
  "./parts",
)}${body}
export default () => <p>{[${Array.from({ length: STARTED }, (_, part) => `part${part}()`)}].join(" ")}</p>;
`

/**
 * An app over `tests/fixtures/basic-react` whose root uses ${PARTS} modules, whose error page uses the first ${STARTED} of them and whose ${PAGES} pages each name three of them, so a build
 * that cuts a module by the pages that name it gives the start a chunk for each. Every module writes its name to `__order` as it runs.
 */
export async function writeManyPages(root: string, more: Record<string, string> = {}): Promise<void> {
  const all = Array.from({ length: PARTS }, (_, part) => part)
  const files: Record<string, string> = {
    "hamur.config.ts": `import { defineConfig } from "hamur"
export default defineConfig(() => ({
  framework: "react",
}))
`,
    "app/global.css": "h1 { color: rgb(1, 2, 3); }\n",
    "app/plugins/styles.client.js": `import "../global.css";
import { definePlugin } from "hamur/app";
export default definePlugin(() => {});
`,
    "app/error.jsx": errorPageOf(),
    "app/root.css": "h1 { color: rgb(4, 5, 6); }\n",
    "app/app.jsx": appOf(),
    "app/pages/index.jsx": `${mark("home")}export default () => <h1>home</h1>;\n`,
  }
  for (const part of all)
    files[`app/parts/part${part}.js`] = `${mark(`part${part}`)}export const part${part} = () => "part ${part}";\n`
  for (let page = 0; page < PAGES; page++)
    files[`app/pages/p${page}.jsx`] = `import { useState } from "react";
${named(uses(page), "../parts")}${mark(`page${page}`)}
export default function Page() {
  const [count, setCount] = useState(0);
  return <main><h1>page ${page}</h1><button type="button" onClick={() => setCount(count + 1)}>{[${uses(page).map((part) => `part${part}()`)}].join(" ")} {count}</button></main>;
}
`
  for (const [file, content] of Object.entries({ ...files, ...more })) {
    await mkdir(dirname(join(root, file)), { recursive: true })
    await writeFile(join(root, file), content)
  }
}

/** An island page beside those pages, `/alone`, whose island names a module of the root too. */
export async function writeManyPagesAndIsland(root: string, more: Record<string, string> = {}): Promise<void> {
  await writeManyPages(root, {
    "hamur.config.ts": `import { defineConfig } from "hamur"
export default defineConfig(() => ({ framework: "react", islands: true }))
`,
    "app/islands/Box.jsx": `import { useState } from "react";
import { part2 } from "../parts/part2.js";
export default function Box() {
  const [count, setCount] = useState(0);
  return <button type="button" onClick={() => setCount(count + 1)}>{part2()} box {count}</button>;
}
`,
    "app/pages/alone.jsx": `import { Island } from "@hamur/adapter-react";
import Box from "../islands/Box.jsx";
export const meta = { hydrate: "islands" };
export default () => <main><h1>alone</h1><Island component={Box} /></main>;
`,
    ...more,
  })
}
