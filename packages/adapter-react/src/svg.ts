import { svgCode, type SvgCode, type SvgNode, type SvgSource, type SvgStyle, type SvgValue } from "hamur/adapter"

function propName(name: string): string {
  if (name === "tabindex") return "tabIndex"
  if (name.startsWith("aria-")) return name
  return name.replace(/[-:]([a-z])/g, (_, letter: string) => letter.toUpperCase())
}

const styleKey = (name: string) => name.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase())

const styleCode = (code: SvgCode, style: SvgStyle): string =>
  `{ ${style.map((declaration) => `${JSON.stringify(styleKey(declaration.name))}: ${code.value(declaration.value)}`).join(", ")} }`

function propsCode(code: SvgCode, attrs: Record<string, SvgValue>, style?: SvgStyle): string {
  const entries = Object.entries(attrs).map(
    ([name, value]) => `${JSON.stringify(propName(name))}: ${code.value(value)}`,
  )
  if (style) entries.push(`"style": ${styleCode(code, style)}`)
  return `{ ${entries.join(", ")} }`
}

function nodeCode(code: SvgCode, node: SvgNode): string {
  if (typeof node === "string" || Array.isArray(node)) return code.value(node)
  const children = node.children.map((child) => nodeCode(code, child))
  return `h(${JSON.stringify(node.tag)}, ${propsCode(code, node.attrs, node.style)}${children.length ? `, ${children.join(", ")}` : ""})`
}

function module(svg: SvgSource): { contents: string; extension: string } {
  const code = svgCode(svg, { title: "title", props: "props" })
  const children = svg.children.map((child) => nodeCode(code, child))
  const hidden = code.hidden ? `${code.hidden} ? { "aria-hidden": "true" } : {}` : "{}"
  const contents = `import { createElement as h, useId } from "react";

export default function SvgComponent({ title, ...props }) {
  const uid = useId().replace(/[^\\w-]/g, "_");
  return h("svg", { ...${propsCode(code, svg.attrs)}, ...(${hidden}), ...props }, title == null ? null : h("title", null, title)${children.length ? `, ${children.join(", ")}` : ""});
}
`
  return { contents, extension: ".js" }
}

export const svgComponent = {
  types: `import("react").FC<import("react").SVGProps<SVGSVGElement> & { title?: string }>`,
  module,
}
