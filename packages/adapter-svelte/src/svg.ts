import { svgCode, type SvgCode, type SvgNode, type SvgSource, type SvgValue } from "hamur/adapter"

const attributesCode = (code: SvgCode, attrs: Record<string, SvgValue>): string =>
  Object.entries(attrs)
    .map(([name, value]) => ` ${name}={${code.value(value)}}`)
    .join("")

function nodeCode(code: SvgCode, node: SvgNode): string {
  if (typeof node === "string" || Array.isArray(node)) return `{${code.value(node)}}`
  return `<${node.tag}${attributesCode(code, code.attrs(node))}>${node.children.map((child) => nodeCode(code, child)).join("")}</${node.tag}>`
}

function module(svg: SvgSource): { contents: string; extension: string } {
  const code = svgCode(svg, { title: "title", props: "rest" })
  const hidden = code.hidden ? `\n  const hidden = $derived(${code.hidden} ? "true" : undefined);` : ""
  const contents = `<script>
  let { title, ...rest } = $props();
  const id = $props.id();
  const uid = id.replace(/[^\\w-]/g, "_");${hidden}
</script>

<svg${attributesCode(code, svg.attrs)}${code.hidden ? " aria-hidden={hidden}" : ""} {...rest}>{#if title != null}<title>{title}</title>{/if}${svg.children.map((child) => nodeCode(code, child)).join("")}</svg>
`
  return { contents, extension: ".svelte" }
}

export const svgComponent = {
  types: `import("svelte").Component<import("svelte/elements").SVGAttributes<SVGSVGElement> & { title?: string }>`,
  module,
}
