import { Fragment, Teleport, h } from "vue"
import type { VNode, VNodeTypes } from "vue"

export { Fragment }

type Props = Record<string, unknown> & { children?: unknown }

/** Vue's own `jsx-runtime` passes a component its children as a plain value, which Vue warns about in development; here a component gets them as its default slot. */
export function jsx(type: VNodeTypes, props: Props, key?: unknown): VNode {
  const { children, ...rest } = props
  if (key !== undefined) rest.key = key
  const slotless = typeof type === "string" || type === Fragment || type === Teleport || children === undefined
  return h(type as never, rest, slotless ? (children as never) : ({ default: () => children } as never))
}

export { jsx as jsxs, jsx as jsxDEV }
