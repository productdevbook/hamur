import { Await, useApp, useRuntimeConfig, useHead, useId } from "@hamur/adapter-html"
import { attributesMarkup, escapeHtml, svgMarkup } from "../render.ts"
import { iconHead, icons } from "../runtime/index.ts"
import type { IconDefaults, IconProps } from "../types.ts"

export type { IconProps }

export type HtmlIconProps = IconProps & { class?: string; [attribute: string]: unknown }

function attributes(values: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [name, value] of Object.entries(values)) {
    if (value === undefined || value === null || value === false) continue
    out[name] = value === true ? "" : String(value)
  }
  return out
}

/** An icon of a collection by name as markup, `<svg>` from the sanitised body or a `<span>` and one CSS rule; other props are attributes. */
export function Icon(props: HtmlIconProps): string {
  const { name, size, mode, title, customize, class: className, ...rest } = props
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
  let markup: string
  if (view.mode === "css") {
    if (view.head !== undefined) useHead(iconHead(view))
    markup = `<span${attributesMarkup({ ...view.attrs, ...attributes(rest) })}></span>`
  } else {
    const uid = useId().replace(/[^\w-]/g, "_")
    markup = `<svg${attributesMarkup({ ...view.attrs, ...attributes(rest) })}>${view.title === undefined ? "" : `<title>${escapeHtml(view.title)}</title>`}${svgMarkup(view.nodes, uid)}</svg>`
  }
  return view.pending ? Await(view.pending, { fallback: markup, then: () => Icon(props) }) : markup
}
