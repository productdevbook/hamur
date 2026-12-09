/**
 * The framework-neutral element model: what the JSX runtime produces and what the `react` shim
 * (`createElement`, `cloneElement`, hooks) works on. An adapter converts it to its own nodes.
 */
export const Fragment: unique symbol = Symbol.for('neutral.fragment')

export class NeutralElement {
  // Vue's `markRaw` flag, and a non-plain prototype so Svelte's `$state` does not proxy it.
  readonly __v_skip = true

  constructor(
    readonly type: unknown,
    readonly props: Record<string, any>,
    readonly key: string | number | null,
  ) {}
}

export function isElement(value: unknown): value is NeutralElement {
  return value instanceof NeutralElement
}

export function createElement(
  type: unknown,
  props?: Record<string, any> | null,
  ...children: any[]
) {
  const { key = null, ...rest } = props ?? {}
  const next: Record<string, any> = { ...rest }
  if (children.length === 1) {
    next.children = children[0]
  } else if (children.length > 1) {
    next.children = children
  }
  return new NeutralElement(type, next, key)
}

export function cloneElement(element: NeutralElement, props?: Record<string, any> | null) {
  const { key = element.key, ...rest } = props ?? {}
  return new NeutralElement(element.type, { ...element.props, ...rest }, key)
}

export function jsx(type: unknown, props: Record<string, any>, key?: string | number) {
  return new NeutralElement(type, props, key ?? props.key ?? null)
}
