import { markdownPageCode } from "hamur/adapter/build"
import type { MarkdownSource } from "hamur/adapter"

function module(source: MarkdownSource): { contents: string; extension: string } {
  const { imports, value, props, head } = markdownPageCode(source)
  const contents = `${imports}import { defineComponent, h } from "vue";
import { useHead } from "@hamur/adapter-vue";
import { MarkdownTree } from "@hamur/adapter-vue/markdown-tree";

const value = ${value};

export default defineComponent({
  name: "MarkdownPage",
  setup() {
${head ? `    useHead(${head});\n` : ""}    return () => h(MarkdownTree, ${props});
  },
});
`
  return { contents, extension: ".js" }
}

export const markdownComponent = { module }
