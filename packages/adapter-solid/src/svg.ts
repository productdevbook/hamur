import { svgCode, type SvgCode, type SvgNode, type SvgSource, type SvgValue } from "hamur/adapter"

// Solid's client writes a style prop through cssText, which rewrites the server's text; a ref sets it as written.
const attributesCode = (code: SvgCode, attrs: Record<string, SvgValue>): string =>
  Object.entries(attrs)
    .map(([name, value]) =>
      name === "style"
        ? ` style={isServer ? ${code.value(value)} : undefined} ref={(element) => element.setAttribute("style", ${code.value(value)})}`
        : ` ${name}={${code.value(value)}}`,
    )
    .join("")

function nodeCode(code: SvgCode, node: SvgNode): string {
  if (typeof node === "string" || Array.isArray(node)) return `{${code.value(node)}}`
  return `<${node.tag}${attributesCode(code, code.attrs(node))}>${node.children.map((child) => nodeCode(code, child)).join("")}</${node.tag}>`
}

function module(svg: SvgSource): { contents: string; extension: string } {
  const code = svgCode(svg, { title: "props.title", props: "rest" })
  const hidden = code.hidden ? ` aria-hidden={${code.hidden} ? "true" : undefined}` : ""
  const contents = `import { createRenderEffect, createUniqueId, isHydrating, omit } from "solid-js";
import { dynamic, isServer } from "@solidjs/web";

const Title = dynamic(() => "title", { static: true });

// Solid compiles a title element outside the root template as an HTML element; a client render makes it in the SVG namespace.
function SvgTitle(props) {
  if (isServer || isHydrating()) return <Title>{props.text}</Title>;
  const title = document.createElementNS("http://www.w3.org/2000/svg", "title");
  createRenderEffect(() => props.text, (text) => {
    title.textContent = text;
  });
  return title;
}

export default function SvgComponent(props) {
  const rest = omit(props, "title");
  const uid = createUniqueId().replace(/[^\\w-]/g, "_");
  return (
    <svg${attributesCode(code, svg.attrs)}${hidden} {...rest}>
      {props.title != null && <SvgTitle text={props.title} />}
      ${svg.children.map((child) => nodeCode(code, child)).join("")}
    </svg>
  );
}
`
  return { contents, extension: ".jsx" }
}

export const svgComponent = {
  types: `import("solid-js").Component<import("@solidjs/web").JSX.SvgSVGAttributes<SVGSVGElement> & { title?: string }>`,
  module,
}
