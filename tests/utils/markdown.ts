import type { MdNode, MdRoot } from "../../packages/hamur/src/markdown/ast.ts"
import { renderMarkdownAst } from "../../packages/hamur/src/markdown/render.ts"

const post = (await Bun.file(`${import.meta.dir}/../../packages/hamur/src/markdown/fixtures/post.json`).json()) as {
  ast: MdRoot
}

/** The post fixture's AST plus an `html` node, text that needs escaping, a blocked link and a component node. */
export const MARKDOWN_AST: MdRoot = [
  "root",
  {},
  ...(post.ast.slice(2) as MdNode[]),
  ["html", {}, `<div class="raw">kept</div>\n`],
  ["p", {}, `a < b & "c" `, ["a", { href: "javascript:alert(1)" }, "x"], " ", ["a", { href: "/ü b" }, "y"]],
  ["x-note", { open: true, hidden: false }, ["p", {}, "inside"]],
] as MdRoot

/** What `renderMarkdownAst(MARKDOWN_AST)` gives in Bun. */
export const MARKDOWN_HTML = renderMarkdownAst(MARKDOWN_AST)

/** An app whose `GET /md` renders `MARKDOWN_AST` at run time. */
export const MARKDOWN_APP: Record<string, string> = {
  "app/pages/index.ts": `export default () => "home";`,
  "GET /md": `import { renderMarkdownAst } from "hamur/markdown";\nconst ast = ${JSON.stringify(MARKDOWN_AST)};\nexport default () => new Response(renderMarkdownAst(ast), { headers: { "content-type": "text/plain; charset=utf-8" } });\n`,
}
