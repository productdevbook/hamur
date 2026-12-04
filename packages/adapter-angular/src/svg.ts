import { svgCode } from "hamur/adapter"
import type { SvgCode, SvgNode, SvgSource, SvgValue } from "hamur/adapter"

const TEXT: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  "@": "&#64;",
  "{": '{{ "{" }}',
  "}": '{{ "}" }}',
}
const ATTRIBUTE: Record<string, string> = { "&": "&amp;", '"': "&quot;", "<": "&lt;", ">": "&gt;" }

/** `{`, `}` and `@` start Angular's blocks and interpolation even as a decoded entity, so a brace is the text of a one-character interpolation. */
const text = (value: string) => value.replace(/[&<>@{}]/g, (char) => TEXT[char]!)
const escaped = (value: string) => value.replace(/[&"<>]/g, (char) => ATTRIBUTE[char]!)

/** The decorator is written through a constant so the compile step does not take this file for a component of the package. */
const COMPONENT = "@Component"

/** A value with no `{ id }` part and no `{` or `}` is a static attribute; the rest is a binding of the expression `svgCode` writes. */
function attribute(code: SvgCode, name: string, value: SvgValue): string {
  if (typeof value === "string" && !/[{}]/.test(value)) return ` ${name}="${escaped(value)}"`
  return ` [attr.${name}]="${escaped(code.value(value))}"`
}

function node(code: SvgCode, child: SvgNode): string {
  if (typeof child === "string") return text(child)
  if (Array.isArray(child)) return `{{ ${escaped(code.value(child))} }}`
  const attrs = Object.entries(code.attrs(child))
    .map(([name, value]) => attribute(code, name, value))
    .join("")
  return `<${child.tag}${attrs}>${child.children.map((inner) => node(code, inner)).join("")}</${child.tag}>`
}

/**
 * A standalone component with no selector, rendered with `NgComponentOutlet`; its only input is `title`. Each
 * `{ id }` part is `uid + "-<id>"`, `uid` being `injectId()` of the instance, the same on the server and in hydration. Angular
 * compiles the module with the app: the core writes it under `<buildDir>/svg` and the compile step finds it there.
 */
function module(svg: SvgSource): { contents: string; extension: string } {
  const code = svgCode(svg, { title: "title()", props: "{}" })
  const root = Object.entries(svg.attrs)
    .map(([name, value]) => attribute(code, name, value))
    .join("")
  const hidden = code.hidden ? ` [attr.aria-hidden]="title() == null ? 'true' : null"` : ""
  const children = svg.children.map((child) => node(code, child)).join("")
  const template = `<svg${root}${hidden}>@if (title() != null) {<title>{{ title() }}</title>}${children}</svg>`
  const contents = `import { Component, NO_ERRORS_SCHEMA, input } from "@angular/core";
import { injectId } from "@hamur/adapter-angular";

${COMPONENT}({
  schemas: [NO_ERRORS_SCHEMA],
  preserveWhitespaces: true,
  template: ${JSON.stringify(template)},
})
export default class SvgComponent {
  readonly title = input<string>();
  protected readonly uid = injectId().replace(/[^\\w-]/g, "_");
}
`
  return { contents, extension: ".ts" }
}

export const svgComponent = { types: `import("@angular/core").Type<{ title?: string }>`, module }
