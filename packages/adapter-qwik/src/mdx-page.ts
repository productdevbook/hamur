import type { MdxPageSource } from "hamur/adapter"

function page({ title, description }: MdxPageSource): string {
  const head = {
    ...(title === undefined ? {} : { title }),
    ...(description === undefined ? {} : { meta: [{ name: "description", content: description }] }),
  }
  return `import { component$ as hamurComponent$ } from "@qwik.dev/core";
import { useHead as hamurUseHead } from "@hamur/adapter-qwik";

export default hamurComponent$(() => {
${Object.keys(head).length ? `  hamurUseHead(${JSON.stringify(head)});\n` : ""}  return <MDXContent />;
});
`
}

export const mdx = {
  jsx: true,
  jsxImportSource: "@qwik.dev/core",
  componentType: `import("@qwik.dev/core").Component<{ components?: import("mdx/types").MDXComponents }>`,
  page,
}
