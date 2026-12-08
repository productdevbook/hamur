import { svgCode, type SvgCode, type SvgNode, type SvgSource } from "hamur/adapter"

function nodeCode(code: SvgCode, node: SvgNode): string {
  if (typeof node === "string" || Array.isArray(node)) return `{${code.value(node)}}`
  return `<${node.tag} {...${code.props(code.attrs(node))}}>${node.children.map((child) => nodeCode(code, child)).join("")}</${node.tag}>`
}

function module(svg: SvgSource): { contents: string; extension: string } {
  const code = svgCode(svg, { title: "title", props: "props" })
  const hidden = code.hidden ? `${code.hidden} ? { "aria-hidden": "true" } : {}` : "{}"
  const contents = `import { component$, useId } from "@qwik.dev/core";

export default component$(({ title, ...props }) => {
  const uid = useId().replace(/[^\\w-]/g, "_");
  const attrs = { ...${code.props(svg.attrs)}, ...(${hidden}), ...props };
  return (
    <svg {...attrs}>
      {title == null ? null : <title>{title}</title>}
      ${svg.children.map((child) => nodeCode(code, child)).join("")}
    </svg>
  );
});
`
  return { contents, extension: ".jsx" }
}

export const svgComponent = {
  types: `import("@qwik.dev/core").Component<import("@qwik.dev/core").PropsOf<"svg"> & { title?: string }>`,
  module,
}
