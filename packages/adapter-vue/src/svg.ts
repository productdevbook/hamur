import { svgCode, type SvgCode, type SvgNode, type SvgSource } from "hamur/adapter"

function nodeCode(code: SvgCode, node: SvgNode): string {
  if (typeof node === "string" || Array.isArray(node)) return code.value(node)
  return `h(${JSON.stringify(node.tag)}, ${code.props(code.attrs(node))}, [${node.children.map((child) => nodeCode(code, child)).join(", ")}])`
}

function module(svg: SvgSource): { contents: string; extension: string } {
  const code = svgCode(svg, { title: "props.title", props: "attrs" })
  const children = svg.children.map((child) => nodeCode(code, child))
  const hidden = code.hidden ? `${code.hidden} ? { "aria-hidden": "true" } : {}` : "{}"
  const contents = `import { defineComponent, h, useId } from "vue";

export default defineComponent({
  name: "SvgComponent",
  inheritAttrs: false,
  props: { title: { type: String, default: undefined } },
  setup(props, { attrs }) {
    const uid = useId().replace(/[^\\w-]/g, "_");
    return () =>
      h("svg", { ...${code.props(svg.attrs)}, ...(${hidden}), ...attrs }, [...(props.title == null ? [] : [h("title", props.title)])${children.length ? `, ${children.join(", ")}` : ""}]);
  },
});
`
  return { contents, extension: ".js" }
}

export const svgComponent = { types: `import("vue").Component`, module }
