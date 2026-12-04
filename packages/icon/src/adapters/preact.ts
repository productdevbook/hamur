import { h, type ComponentChildren, type SVGAttributes } from "preact"
import { useEffect, useState } from "preact/hooks"
import { useApp, useRuntimeConfig, useHead, useId } from "@hamur/adapter-preact"
import type { SvgNode } from "hamur/adapter"
import { svgAttributes, svgValue } from "../render.ts"
import { iconHead, icons } from "../runtime/index.ts"
import type { IconDefaults, IconProps } from "../types.ts"

export type { IconProps }

export type PreactIconProps = IconProps & Omit<SVGAttributes<SVGSVGElement>, keyof IconProps | "ref" | "children">

function element(node: SvgNode, uid: string): ComponentChildren {
  if (typeof node === "string" || Array.isArray(node)) return svgValue(node, uid)
  return h(
    node.tag,
    svgAttributes(node, uid) as Record<string, any>,
    ...node.children.map((child) => element(child, uid)),
  )
}

/** An icon of a collection by name, drawn as `<svg>` from the sanitised body, or as a `<span>` and one CSS rule. */
export function Icon({
  name,
  size,
  mode,
  title,
  customize,
  class: className,
  className: alias,
  ...rest
}: PreactIconProps): ComponentChildren {
  const uid = useId().replace(/[^\w-]/g, "_")
  const seen = icons.version()
  const [, update] = useState(0)
  useEffect(() => {
    if (icons.version() !== seen) update((count) => count + 1)
    return icons.subscribe(() => update((count) => count + 1))
  }, [])
  const config = (useRuntimeConfig().public as { icon?: IconDefaults }).icon
  const view = icons.view(
    useApp(),
    {
      name,
      size,
      mode,
      title,
      customize,
      class: [className, alias].filter((value) => typeof value === "string" && value !== "").join(" ") || undefined,
      labelled: rest["aria-label"] != null || rest["aria-labelledby"] != null,
    },
    config,
  )
  useHead(iconHead(view))
  const props: Record<string, any> = { ...view.attrs, ...rest }
  if (view.mode === "css") return h("span", props)
  return h(
    "svg",
    props,
    view.title === undefined ? null : h("title", null, view.title),
    ...view.nodes.map((node) => element(node, uid)),
  )
}
