import { join } from "node:path"
import { svgCode, type SvgCode, type SvgNode, type SvgSource, type SvgValue } from "hamur/adapter"

const SVG_ID = join(import.meta.dir, "runtime/svg-id.ts")
const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }
const escape = (text: string) => text.replace(/[&<>"]/g, (char) => ESCAPES[char]!)
const literal = (text: string) => text.replace(/[\\`]|\$\{/g, (found) => `\\${found}`)

const valueMarkup = (value: SvgValue): string =>
  typeof value === "string"
    ? literal(escape(value))
    : value
        .map((part) => (typeof part === "string" ? literal(escape(part)) : `\${uid}-${literal(escape(part.id))}`))
        .join("")

function nodeMarkup(code: SvgCode, node: SvgNode): string {
  if (typeof node === "string" || Array.isArray(node)) return valueMarkup(node)
  const attributes = Object.entries(code.attrs(node))
    .map(([name, value]) => ` ${name}="${valueMarkup(value)}"`)
    .join("")
  return `<${node.tag}${attributes}>${node.children.map((child) => nodeMarkup(code, child)).join("")}</${node.tag}>`
}

function module(svg: SvgSource): { contents: string; extension: string } {
  const code = svgCode(svg, { title: "title", props: "rest" })
  const hidden = code.hidden ? `${code.hidden} ? { "aria-hidden": "true" } : {}` : "{}"
  const contents = `import { svgInstanceId } from ${JSON.stringify(SVG_ID)};

const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
const escape = (value) => String(value).replace(/[&<>"]/g, (char) => ESCAPES[char]);

export default function SvgComponent(props = {}) {
  const { title, ...rest } = props;
  const uid = svgInstanceId();
  const attributes = {
    ...${code.props(svg.attrs)},
    ...(${hidden}),
    ...rest,
  };
  let out = "";
  for (const [name, value] of Object.entries(attributes)) {
    if (value === undefined || value === null || value === false) continue;
    out += value === true ? \` \${name}\` : \` \${name}="\${escape(value)}"\`;
  }
  return \`<svg\${out}>\${title == null ? "" : \`<title>\${escape(title)}</title>\`}\` + \`${svg.children.map((child) => nodeMarkup(code, child)).join("")}\` + "</svg>";
}
`
  return { contents, extension: ".js" }
}

export const svgComponent = {
  types: `(props?: Record<string, string | number | boolean> & { title?: string }) => string`,
  module,
}
