import type { MdxPageSource } from "hamur/adapter"

function page({ title, description }: MdxPageSource): string {
  const head = {
    ...(title === undefined ? {} : { title }),
    ...(description === undefined ? {} : { meta: [{ name: "description", content: description }] }),
  }
  return `import { defineComponent as hamurDefineComponent, h as hamurH } from "vue";
import { useHead as hamurUseHead } from "@hamur/adapter-vue";

export default hamurDefineComponent({
  name: "MdxPage",
  setup(props, { attrs }) {
${Object.keys(head).length ? `    hamurUseHead(${JSON.stringify(head)});\n` : ""}    return () => hamurH(MDXContent, attrs);
  },
});
`
}

export const mdx = { jsxImportSource: "@hamur/adapter-vue", componentType: `import("vue").Component`, page }
