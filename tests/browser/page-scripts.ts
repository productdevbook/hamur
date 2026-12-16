import { expect } from "bun:test"
import { editFile, type Page } from "./runner.ts"

/** Notes each start with its page and each cleanup, changes an attribute of `<html>`, and marks the button that was clicked. */
const COPY = `const log = ((window as unknown as { pageScripts?: string[] }).pageScripts ??= []);
log.push("top");

export default function copy(): () => void {
  log.push("start " + location.pathname + location.search);
  document.documentElement.dataset.pageScript = "ready";
  const onClick = (event: MouseEvent) => {
    const button = (event.target as Element).closest<HTMLElement>("button[data-copy]");
    if (button) button.dataset.copied = "yes";
  };
  document.addEventListener("click", onClick);
  return () => {
    log.push("stop");
    document.removeEventListener("click", onClick);
  };
}
`

const THEME = `{ innerHTML: () => { document.documentElement.dataset.theme = "stored"; } }`
const HREFS = {
  full: "/ps-full",
  other: "/ps-other",
  query: "/ps-other?tab=2",
  hash: "/ps-other?tab=2#end",
  plain: "/ps-plain",
}
const LINKS = Object.entries(HREFS).map(([name, to]) => ({ name: `To ${name}`, to }))

interface PageText {
  title: string
  meta?: string
  copy?: boolean
  theme?: boolean
  island?: boolean
  swapTo?: string
  links?: boolean
}

const PAGES: Record<string, PageText> = {
  "ps-full": { title: "Full page", copy: true, links: true },
  "ps-other": { title: "Other page", copy: true, links: true },
  "ps-plain": { title: "Plain page", links: true },
  "ps-spa": { title: "Browser page", meta: "{ ssr: false }", copy: true, links: true },
  "ps-static": { title: "Static page", meta: "{ scripts: false }", copy: true, theme: true },
  "ps-still": { title: "Still page", meta: '{ hydrate: "islands" }', copy: true },
  "ps-island": {
    title: "Island page",
    meta: '{ hydrate: "islands" }',
    copy: true,
    island: true,
    swapTo: "/ps-island-b",
  },
  "ps-island-b": {
    title: "Second island page",
    meta: '{ hydrate: "islands" }',
    copy: true,
    island: true,
    swapTo: "/ps-island",
  },
}

function htmlPage({ title, meta, copy, theme, island, swapTo, links }: PageText): string {
  const parts = [
    swapTo ? `<nav data-hamur-swap><a href="${swapTo}">Swap</a></nav>` : "",
    `<h1>${title}</h1>`,
    copy ? "${copyButton()}${copyButton()}" : "",
    island ? '${island(Counter, { start: 0, label: "Count" })}' : "",
    links ? LINKS.map(({ name, to }) => `\${Link({ to: "${to}", children: "${name}" })}`).join(" ") : "",
    '<p id="end">End</p>',
  ]
  return `import { island, Link, useHead } from "@hamur/adapter-html";
import { copyButton } from "../components/copy-button.ts";
import Counter from "../islands/Counter.ts";
${meta ? `export const meta = ${meta};\n` : ""}
export default function Page() {
  ${theme ? `useHead({ script: [${THEME}] });` : ""}
  return \`<main>${parts.join("")}</main>\`;
}
void [island, Link, useHead, copyButton, Counter];
`
}

function reactPage({ title, meta, copy, theme, island, swapTo, links }: PageText): string {
  const parts = [
    swapTo ? `<nav data-hamur-swap=""><a href="${swapTo}">Swap</a></nav>` : "",
    `<h1>${title}</h1>`,
    copy ? "<CopyButton /><CopyButton />" : "",
    island ? '<Island component={Counter} props={{ start: 0, label: "Count" }} />' : "",
    links ? LINKS.map(({ name, to }) => `<Link to="${to}">${name}</Link>`).join("{' '}") : "",
    '<p id="end">End</p>',
  ]
  const imports = [...(island ? ["Island"] : []), ...(links ? ["Link"] : []), ...(theme ? ["useHead"] : [])]
  return `${imports.length ? `import { ${imports.join(", ")} } from "@hamur/adapter-react";\n` : ""}${copy ? 'import CopyButton from "../components/CopyButton.tsx";\n' : ""}${island ? 'import Counter from "../islands/Counter.tsx";\n' : ""}${meta ? `export const meta = ${meta};\n` : ""}
export default function Page() {
  ${theme ? `useHead({ script: [${THEME}] });` : ""}
  return <main>${parts.join("")}</main>;
}
`
}

/** A component that mounts on a click, and an island only the browser renders, each the only one of its page to name the script. */
const REACT_FILES: Record<string, string> = {
  "pages/ps-late.tsx": `import { useState } from "react";
import CopyButton from "../components/CopyButton.tsx";

export default function Page() {
  const [open, setOpen] = useState(false);
  return <main><h1>Late page</h1><button type="button" onClick={() => setOpen(!open)}>Toggle</button>{open && <CopyButton />}</main>;
}
`,
  "islands/CopyIsland.tsx": `export { default } from "../components/CopyButton.tsx";\n`,
  "pages/ps-only.tsx": `import { Island } from "@hamur/adapter-react";
import CopyIsland from "../islands/CopyIsland.tsx";

export const meta = { hydrate: "islands" };

export default function Page() {
  return <main><nav data-hamur-swap=""><a href="/ps-none">Swap</a></nav><h1>Only page</h1><Island component={CopyIsland} props={{}} on="only" /></main>;
}
`,
  "pages/ps-none.tsx": `import { Island } from "@hamur/adapter-react";
import Counter from "../islands/Counter.tsx";

export const meta = { hydrate: "islands" };

export default function Page() {
  return <main><nav data-hamur-swap=""><a href="/ps-only">Swap</a></nav><h1>No script page</h1><Island component={Counter} props={{ start: 0, label: "Count" }} /></main>;
}
`,
}

/** A server route whose answer is a visitor's markup, which starts with a page script's tag; the parser puts it in `<head>`. */
const VISITOR = `import { defineHandler } from "hamur/server";

export const visitor = defineHandler({
  route: "/ps-visitor",
  method: "GET",
  raw: true,
  handler: () =>
    new Response(
      '<script type="module" src="data:text/javascript,document.documentElement.dataset.visitor=1" data-hamur-script="" data-hamur-head></script><h1>Visitor page</h1>',
      { headers: { "content-type": "text/html; charset=utf-8" } },
    ),
});
`

export type PageScriptLibrary = "html" | "react"

/** Writes the pages into a copy of `tests/fixtures/islands-<library>`; `config` goes first in its config. */
export async function addPageScripts(root: string, library: PageScriptLibrary, config = ""): Promise<void> {
  const write = (path: string, text: string) => Bun.write(`${root}/app/${path}`, text)
  await write("components/copy.ts", COPY)
  await Bun.write(`${root}/server/visitor.ts`, VISITOR)
  await Bun.write(`${root}/server/index.ts`, 'export { visitor } from "./visitor.ts";\n')
  if (library === "html")
    await write(
      "components/copy-button.ts",
      `import { useHead } from "@hamur/adapter-html";
import copy from "./copy.ts?script";

export const copyButton = () => {
  useHead({ script: [copy] });
  return '<button type="button" data-copy>Copy</button>';
};
`,
    )
  else
    await write(
      "components/CopyButton.tsx",
      `import { useHead } from "@hamur/adapter-react";
import copy from "./copy.ts?script";

export default function CopyButton() {
  useHead({ script: [copy] });
  return <button type="button" data-copy="">Copy</button>;
}
`,
    )
  if (library === "react") for (const [path, text] of Object.entries(REACT_FILES)) await write(path, text)
  for (const [name, page] of Object.entries(PAGES))
    await write(`pages/${name}.${library === "html" ? "ts" : "tsx"}`, (library === "html" ? htmlPage : reactPage)(page))
  if (config)
    await editFile(root, "hamur.config.ts", (source) =>
      source.replace("export default defineConfig(() => ({", `export default defineConfig(() => ({ ${config},`),
    )
}

/** What the page script noted so far in this document. */
export const READ_LOG = "window.pageScripts ?? []"
/** Whether a click on the first button reached the page script. */
export const COPIED = `document.querySelector("button[data-copy]")?.dataset.copied ?? null`

const waitForLog = (page: Page, log: string[]) =>
  page.waitFor(
    () => page.evaluate<string[]>(READ_LOG),
    (found) => found.length >= log.length,
    `the page script's log ${JSON.stringify(log)}`,
  )

/** Waits for `log`, then long enough for a start or a cleanup too many to show. */
export async function expectLog(page: Page, log: string[]): Promise<void> {
  await waitForLog(page, log)
  await Bun.sleep(150)
  expect(await page.evaluate<string[]>(READ_LOG)).toEqual(log)
}

export async function expectCopyWorks(page: Page): Promise<void> {
  await page.evaluate(
    `void document.querySelectorAll("button[data-copy]").forEach((button) => { delete button.dataset.copied })`,
  )
  await page.click("Copy")
  await page.waitFor(
    () => page.evaluate<string | null>(COPIED),
    (value) => value === "yes",
    "the page script to take the click",
  )
}
