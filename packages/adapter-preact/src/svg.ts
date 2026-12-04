import { svgCode, type SvgCode, type SvgNode, type SvgSource } from "hamur/adapter"

function nodeCode(code: SvgCode, node: SvgNode): string {
  if (typeof node === "string" || Array.isArray(node)) return code.value(node)
  const children = node.children.map((child) => nodeCode(code, child))
  return `h(${JSON.stringify(node.tag)}, ${code.props(code.attrs(node))}${children.length ? `, ${children.join(", ")}` : ""})`
}

function module(svg: SvgSource): { contents: string; extension: string } {
  const code = svgCode(svg, { title: "title", props: "props" })
  const children = svg.children.map((child) => nodeCode(code, child))
  const hidden = code.hidden ? `${code.hidden} ? { "aria-hidden": "true" } : {}` : "{}"
  const contents = `import { h } from "preact";
import { useId } from "preact/hooks";

export default function SvgComponent({ title, ...props }) {
  const uid = useId().replace(/[^\\w-]/g, "_");
  return h("svg", { ...${code.props(svg.attrs)}, ...(${hidden}), ...props }, title == null ? null : h("title", null, title)${children.length ? `, ${children.join(", ")}` : ""});
}
`
  return { contents, extension: ".js" }
}

export const svgComponent = {
  types: `import("preact").FunctionComponent<import("preact").SVGAttributes<SVGSVGElement> & { title?: string }>`,
  module,
}
