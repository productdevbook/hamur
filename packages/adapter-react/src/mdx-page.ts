import type { MdxPageSource } from "hamur/adapter"

function page({ title, description }: MdxPageSource): string {
  const head = {
    ...(title === undefined ? {} : { title }),
    ...(description === undefined ? {} : { meta: [{ name: "description", content: description }] }),
  }
  return `import { createElement as hamurCreateElement } from "react";
import { useHead as hamurUseHead } from "@hamur/adapter-react";

export default function MdxPage(props) {
${Object.keys(head).length ? `  hamurUseHead(${JSON.stringify(head)});\n` : ""}  return hamurCreateElement(MDXContent, props);
}
`
}

export const mdx = {
  jsxImportSource: "react",
  componentType: `import("react").FC<{ components?: import("mdx/types").MDXComponents }>`,
  page,
}
