import { createElement, useSyncExternalStore, type ReactNode, type SVGProps } from "react"
import { useApp, useRuntimeConfig, useHead, useId } from "@hamur/adapter-react"
import type { SvgNode } from "hamur/adapter"
import { svgValue } from "../render.ts"
import { iconHead, icons } from "../runtime/index.ts"
import type { IconDefaults, IconProps } from "../types.ts"

export type { IconProps }

export type ReactIconProps = IconProps & Omit<SVGProps<SVGSVGElement>, keyof IconProps | "ref" | "children">

function propName(name: string): string {
  if (name === "class") return "className"
  if (name === "tabindex") return "tabIndex"
  if (name.startsWith("aria-") || name.startsWith("data-")) return name
  return name.replace(/[-:]([a-z])/g, (_, letter: string) => letter.toUpperCase())
}

const styleKey = (name: string): string => name.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase())

const h = (tag: string, props: Record<string, unknown> | null, ...children: ReactNode[]): ReactNode =>
  createElement(tag, props, ...children)

function styleObject(text: string): Record<string, string> {
  return Object.fromEntries(
    text
      .split(";")
      .filter(Boolean)
      .map((declaration) => [
        styleKey(declaration.slice(0, declaration.indexOf(":"))),
        declaration.slice(declaration.indexOf(":") + 1),
      ]),
  )
}

function rootProps(attrs: Record<string, string>): Record<string, unknown> {
  const props: Record<string, unknown> = {}
  for (const [name, value] of Object.entries(attrs))
    props[name === "style" ? "style" : propName(name)] = name === "style" ? styleObject(value) : value
  return props
}

function element(node: SvgNode, uid: string): ReactNode {
  if (typeof node === "string" || Array.isArray(node)) return svgValue(node, uid)
  const props: Record<string, unknown> = {}
  for (const [name, value] of Object.entries(node.attrs)) props[propName(name)] = svgValue(value, uid)
  if (node.style)
    props.style = Object.fromEntries(
      node.style.map((declaration) => [styleKey(declaration.name), svgValue(declaration.value, uid)]),
    )
  return h(node.tag, props, ...node.children.map((child) => element(child, uid)))
}

/** An icon of a collection by name, drawn as `<svg>` from the sanitised body, or as a `<span>` and one CSS rule. */
export function Icon({ name, size, mode, title, customize, className, ...rest }: ReactIconProps): ReactNode {
  const uid = useId().replace(/[^\w-]/g, "_")
  useSyncExternalStore(icons.subscribe, icons.version, icons.version)
  const view = icons.view(
    useApp(),
    {
      name,
      size,
      mode,
      title,
      customize,
      class: className,
      labelled: rest["aria-label"] != null || rest["aria-labelledby"] != null,
    },
    (useRuntimeConfig().public as { icon?: IconDefaults }).icon,
  )
  useHead(iconHead(view))
  const props = { ...rootProps(view.attrs), ...rest }
  if (view.mode === "css") return h("span", props)
  return h(
    "svg",
    props,
    view.title === undefined ? null : h("title", null, view.title),
    ...view.nodes.map((node) => element(node, uid)),
  )
}
