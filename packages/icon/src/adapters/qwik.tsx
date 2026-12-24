import {
  $,
  component$,
  jsx,
  useId,
  useSignal,
  type JSXOutput,
  type PropsOf,
  type QRL,
} from "@qwik.dev/core"
import { isServer } from "@qwik.dev/core/build"
import { useApp, useHead } from "@hamur/adapter-qwik"
import { runtimeConfigOf, type SvgNode } from "hamur/adapter"
import { svgAttributes, svgValue } from "../render.ts"
import { icons } from "../runtime/index.ts"
import type { IconCustomize, IconDefaults, IconProps } from "../types.ts"

export type { IconProps }

export type QwikIconProps = Omit<IconProps, "customize"> & {
  /** Receives the icon's body and returns the one drawn. */
  customize$?: QRL<IconCustomize>
} & Omit<PropsOf<"svg">, keyof IconProps | "ref" | "children">

function element(node: SvgNode, uid: string, key: number): JSXOutput {
  if (typeof node === "string" || Array.isArray(node)) return svgValue(node, uid)
  const children = node.children.map((child, index) => element(child, uid, index))
  return jsx(node.tag as "g", { ...svgAttributes(node, uid), children }, key)
}

/** The page's one `<style>` of the CSS-mode rules. */
const IconStyle = component$((props: { text: string }) => {
  useHead({ style: [{ key: "hamur-icons", innerHTML: props.text }] })
  return null
})

/** An icon of a collection by name, drawn as `<svg>` from the sanitised body, or as a `<span>` and one CSS rule. */
export const Icon = component$((props: QwikIconProps) => {
  const { name, size, mode, title, customize$, class: className, ...rest } = props
  if (customize$ && !customize$.resolved) throw customize$.resolve()
  const uid = useId().replace(/[^\w-]/g, "_")
  const answers = useSignal(0)
  const retry$ = $(() => {
    answers.value++
  })
  // read so that an answer to a fetch renders the icon again
  void answers.value
  const app = useApp()
  const view = icons.view(
    app,
    {
      name,
      size,
      mode,
      title,
      customize: customize$?.resolved,
      class: typeof className === "string" && className !== "" ? className : undefined,
      labelled: rest["aria-label"] != null || rest["aria-labelledby"] != null,
    },
    (runtimeConfigOf(app).public as { icon?: IconDefaults }).icon,
  )
  if (view.pending) void view.pending.then(() => answers.value++)
  // a resumed page renders nothing, so an icon the server had none of asks for itself once it is seen
  const missing = view.mode === "svg" ? view.attrs.viewBox === undefined : !view.rule
  const attrs = { ...view.attrs, ...rest, ...(isServer && missing ? { onQVisible$: retry$ } : {}) }
  if (view.mode === "css")
    return (
      <>
        <span {...(attrs as PropsOf<"span">)} />
        {view.head === undefined ? null : <IconStyle text={view.head} />}
      </>
    )
  return (
    <svg {...(attrs as PropsOf<"svg">)}>
      {view.title === undefined ? null : <title>{view.title}</title>}
      {view.nodes.map((node, index) => element(node, uid, index))}
    </svg>
  )
})
