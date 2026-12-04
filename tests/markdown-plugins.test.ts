import { expect, test } from "bun:test"
import { build } from "../packages/hamur/src/build/build.ts"
import { createContext } from "../packages/hamur/src/build/context.ts"
import { createApp, serveOutput, type ServedOutput } from "./utils/app.ts"

const REMARK_UPPER = `export default function remarkUpper() {
  return (tree) => {
    const visit = (node) => {
      if (node.type === "text") node.value = node.value.toUpperCase();
      for (const child of node.children ?? []) visit(child);
    };
    visit(tree);
  };
}
`

const REHYPE_H2_CLASS = `export default function rehypeH2Class(options = {}) {
  return async (tree) => {
    const visit = (node) => {
      if (node.type === "element" && node.tagName === "h2") node.properties = { ...node.properties, className: [...(node.properties.className ?? []), options.className] };
      for (const child of node.children ?? []) visit(child);
    };
    visit(tree);
  };
}
`

const CONFIG = `import remarkUpper from "./plugins/remark-upper.js";
import rehypeH2Class from "./plugins/rehype-h2-class.js";

export default {
  framework: "fake",
  preset: "node",
  markdown: { remarkPlugins: [remarkUpper], rehypePlugins: [[rehypeH2Class, { className: "section" }]] },
};
`

test("a local remark plugin uppercases the text and a rehype plugin adds a class to every h2 of an .md import", async () => {
  const app = await createApp(
    {
      "app/pages/index.ts": `export default () => "home";`,
      "plugins/remark-upper.js": REMARK_UPPER,
      "plugins/rehype-h2-class.js": REHYPE_H2_CLASS,
      "content/post.md": "# Title\n\n## Part one\n\nSome *text*.\n\n## Part two\n",
      "GET /md": `import post from "../../content/post.md";\nexport default () => new Response(post.html, { headers: { "content-type": "text/plain; charset=utf-8" } });\n`,
    },
    CONFIG,
  )
  let served: ServedOutput | undefined
  try {
    await build(await createContext({ rootDir: app.root }))
    served = await serveOutput(app.root, "node")
    expect(await (await fetch(`${served.origin}/md`)).text()).toBe(
      '<h1 id="title">TITLE</h1><h2 id="part-one" class="section">PART ONE</h2><p>SOME <em>TEXT</em>.</p><h2 id="part-two" class="section">PART TWO</h2>',
    )
  } finally {
    await served?.stop()
    await app.cleanup()
  }
}, 120_000)
