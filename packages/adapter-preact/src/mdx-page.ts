import type { MdxPageSource } from "hamur/adapter"

function page({ title, description }: MdxPageSource): string {
  const head = {
    ...(title === undefined ? {} : { title }),
    ...(description === undefined ? {} : { meta: [{ name: "description", content: description }] }),
  }
  return `import { h as hamurH } from "preact";
import { useHead as hamurUseHead } from "@hamur/adapter-preact";

export default function MdxPage(props) {
${Object.keys(head).length ? `  hamurUseHead(${JSON.stringify(head)});\n` : ""}  return hamurH(MDXContent, props);
}
`
}

export const mdx = {
  jsxImportSource: "preact",
  componentType: `import("preact").FunctionComponent<{ components?: import("mdx/types").MDXComponents }>`,
  page,
}
