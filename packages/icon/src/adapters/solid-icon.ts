import {
  createComponent,
  createMemo,
  createSignal,
  isHydrating,
  merge,
  omit,
  onCleanup,
  type Component,
} from "solid-js"
import { dynamic, isServer, spread, type JSX } from "@solidjs/web"
import { useApp, useRuntimeConfig, useHead, useId } from "@hamur/adapter-solid"
import type { SvgNode } from "hamur/adapter"
import { SVG_NAMESPACE, svgAttributes, svgValue } from "../render.ts"
import { iconHead, type Icons } from "../runtime/icons.ts"
import type { IconDefaults, IconProps } from "../types.ts"

export type SolidIconProps = IconProps & Omit<JSX.SvgSVGAttributes<SVGSVGElement>, keyof IconProps | "ref" | "children">

const OWN = ["name", "size", "mode", "title", "customize", "class"] as const

const tags = new Map<string, Component<Record<string, unknown>>>()

function tagged(tag: string): Component<Record<string, unknown>> {
  let made = tags.get(tag)
  if (!made) tags.set(tag, (made = dynamic(() => tag, { static: true }) as Component<Record<string, unknown>>))
  return made
}

/** Solid makes a tag outside its SVG list (`title`, `a`) as an HTML element, so a client render creates each element in the SVG namespace itself. */
function svgElement(tag: string, props: Record<string, unknown>): JSX.Element {
  if (isServer || isHydrating()) return createComponent(tagged(tag), props)
  const element = document.createElementNS(SVG_NAMESPACE, tag)
  spread(element, props)
  return element as unknown as JSX.Element
}

// Solid's client writes a style prop through cssText, which rewrites the server's text, so a ref sets it as written.
function withStyle(attrs: Record<string, string>): Record<string, unknown> {
  const { style, ...rest } = attrs
  const out: Record<string, unknown> = { ...rest }
  if (style === undefined) return out
  return isServer ? { ...out, style } : { ...out, ref: (element: Element) => element.setAttribute("style", style) }
}

function element(node: SvgNode, uid: string): JSX.Element {
  if (typeof node === "string" || Array.isArray(node)) return svgValue(node, uid)
  return svgElement(node.tag, {
    ...withStyle(svgAttributes(node, uid)),
    get children() {
      return node.children.map((child) => element(child, uid))
    },
  })
}

/** `Icon` over `icons`, so a test renders it without the build's options module. */
export const createIcon = (icons: Icons) =>
  function Icon(props: SolidIconProps): JSX.Element {
    const own = props
    const rest = omit(props, ...OWN)
    const app = useApp()
    const config = useRuntimeConfig().public as { icon?: IconDefaults }
    const uid = useId().replace(/[^\w-]/g, "_")
    const [answers, answered] = createSignal(icons.version())
    onCleanup(icons.subscribe(() => answered(icons.version())))
    const view = createMemo(() => {
      answers()
      return icons.view(
        app,
        {
          name: own.name,
          size: own.size,
          mode: own.mode,
          title: own.title,
          customize: own.customize,
          class: typeof own.class === "string" && own.class !== "" ? own.class : undefined,
          labelled: rest["aria-label"] != null || rest["aria-labelledby"] != null,
        },
        config.icon,
      )
    })
    useHead(() => iconHead(view()))
    return (() => {
      const current = view()
      if (current.mode === "css") return createComponent(tagged("span"), merge(withStyle(current.attrs), rest))
      const children = () => [
        ...(current.title === undefined ? [] : [svgElement("title", { children: current.title })]),
        ...current.nodes.map((node) => element(node, uid)),
      ]
      return svgElement(
        "svg",
        merge(withStyle(current.attrs), rest, {
          get children() {
            return children()
          },
        }),
      )
    }) as unknown as JSX.Element
  }
