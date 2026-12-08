import { markdownPageCode } from "hamur/adapter/build"
import type { MarkdownSource } from "hamur/adapter"

function module(source: MarkdownSource): { contents: string; extension: string } {
  const { imports, value, props, head } = markdownPageCode(source)
  const contents = `import { component$ } from "@qwik.dev/core";
${imports}import { MarkdownRenderer, useHead } from "@hamur/adapter-qwik";

const value = ${value};

export default component$(() => {
${head ? `  useHead(${head});\n` : ""}  return <MarkdownRenderer {...${props}} />;
});
`
  return { contents, extension: ".tsx" }
}

export const markdownComponent = { module }
