import { createSignal } from 'solid-js'
import { Dynamic } from '@solidjs/web'
import type { PartSpec, TreeSpec } from '@hamur/ui-behavior-tests/primitive'

export const TAGS = { root: 'span', item: 'span', trigger: 'button', popup: 'div' } as const
const OPTIONS = ['checked', 'defaultChecked', 'disabled', 'orientation'] as const

type Parts = Record<string, any>

/** The conformance tree through Solid's parts; `setOptions` rewrites the root's options. */
export function buildTree(Parts: Parts, tree: TreeSpec, counts: Map<string, number>) {
  const [options, setOptions] = createSignal<Record<string, unknown>>(tree.options ?? {})
  const props = (slot: string, spec: PartSpec = {}, key?: number) => {
    const name = key === undefined ? slot : `${slot}:${key}`
    const result: Record<string, unknown> = {
      ...spec.props,
      class: (state: unknown) => {
        counts.set(name, (counts.get(name) ?? 0) + 1)
        return spec.className?.(state)
      },
    }
    for (const [type, handler] of Object.entries(spec.on ?? {})) {
      result[`on${type.charAt(0).toUpperCase()}${type.slice(1)}`] = handler
    }
    if (spec.render) {
      const { tag, attrs, on } = spec.render
      const handlers: Record<string, unknown> = {}
      for (const [type, handler] of Object.entries(on ?? {})) {
        handlers[`on${type.charAt(0).toUpperCase()}${type.slice(1)}`] = handler
      }
      result.render = (merged: Record<string, unknown>) => (
        <Dynamic component={tag} {...handlers} {...merged} {...attrs} />
      )
    }
    if (spec.renderItem !== undefined) {
      const key = spec.renderItem
      result.render = (merged: Record<string, unknown>) => (
        <Parts.Item {...merged} key={key} data-key={key} />
      )
    }
    return result
  }
  const rootProps = props('root', tree.root)
  for (const name of OPTIONS) {
    Object.defineProperty(rootProps, name, { enumerable: true, get: () => options()[name] })
  }
  return {
    setOptions,
    element: () => (
      <Parts.Root {...rootProps}>
        {(tree.items ?? []).map((key) => (
          <Parts.Item {...props('item', {}, key)} key={key} data-key={key} />
        ))}
        {tree.trigger ? <Parts.Trigger {...props('trigger', tree.trigger)} /> : undefined}
        {tree.popup ? <Parts.Popup {...props('popup', tree.popup)} /> : undefined}
      </Parts.Root>
    ),
  }
}
