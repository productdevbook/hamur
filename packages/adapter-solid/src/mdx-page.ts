import type { MdxPageSource } from "hamur/adapter"

function page({ title, description }: MdxPageSource): string {
  const head = {
    ...(title === undefined ? {} : { title }),
    ...(description === undefined ? {} : { meta: [{ name: "description", content: description }] }),
  }
  return `import { createComponent as hamurCreateComponent } from "solid-js";
import { useHead as hamurUseHead } from "@hamur/adapter-solid";

export default function MdxPage() {
${Object.keys(head).length ? `  hamurUseHead(${JSON.stringify(head)});\n` : ""}  return hamurCreateComponent(MDXContent, {});
}
`
}

export const mdx = { jsx: true, page }
