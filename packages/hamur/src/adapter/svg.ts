import type { SvgSource, SvgStyle, SvgValue } from "./types.ts"

export interface SvgCode {
  /** A JavaScript expression for the value; each `{ id }` part is `uid + "-<id>"`. */
  value(value: SvgValue): string
  /** The element's attributes with its `style` list written in as one `name:value;…` value, for a library that takes a style string. */
  attrs(node: { attrs: Record<string, SvgValue>; style?: SvgStyle }): Record<string, SvgValue>
  /** A JavaScript object literal of the attributes, each name passed through `name`. */
  props(attrs: Record<string, SvgValue>, name?: (name: string) => string): string
  /** A JavaScript condition, true when a decorative file gets no title or label from its props; undefined when the file labels itself. */
  hidden: string | undefined
}

/** The code every adapter's `svgComponent.module` writes alike. `title` and `props` name the module's variables for the title prop and the other props. */
export function svgCode(svg: SvgSource, names: { title: string; props: string }): SvgCode {
  const value = (value: SvgValue): string =>
    typeof value === "string"
      ? JSON.stringify(value)
      : value
          .map((part) => (typeof part === "string" ? JSON.stringify(part) : `uid + ${JSON.stringify(`-${part.id}`)}`))
          .join(" + ")
  const props = (attrs: Record<string, SvgValue>, name: (name: string) => string = (same) => same) =>
    `{ ${Object.entries(attrs)
      .map(([key, entry]) => `${JSON.stringify(name(key))}: ${value(entry)}`)
      .join(", ")} }`
  const attrs = (node: { attrs: Record<string, SvgValue>; style?: SvgStyle }): Record<string, SvgValue> => {
    if (!node.style) return node.attrs
    const style: Array<string | { id: string }> = []
    for (const [index, declaration] of node.style.entries()) {
      for (const part of [
        `${index ? ";" : ""}${declaration.name}:`,
        ...(typeof declaration.value === "string" ? [declaration.value] : declaration.value),
      ]) {
        if (typeof part === "string" && typeof style.at(-1) === "string") style[style.length - 1] += part
        else style.push(part)
      }
    }
    return { ...node.attrs, style: style.length === 1 && typeof style[0] === "string" ? style[0] : style }
  }
  const hidden = svg.decorative
    ? `${names.title} == null && ${names.props}["aria-label"] == null && ${names.props}["aria-labelledby"] == null`
    : undefined
  return { value, attrs, props, hidden }
}
