import { createRawSnippet, type Component } from 'svelte'
import { expect, it } from 'vitest'
import { cn } from '../../styles/utils.ts'
import Group from './fixtures/Group.svelte'
import { mount } from './mount.ts'

/** Mounts `items` inside `Outer` (a component or an element's tag). */
export function mountGroup(
  Outer: Component<any> | string,
  outer: Record<string, unknown>,
  items: Array<{ Component: Component<any>; props?: Record<string, unknown> }>,
) {
  return mount(Group, { Outer, outer, items })
}

/** A styled part mounted alone, with the class string it should carry. */
export interface PartRow {
  name: string
  Component: Component<any>
  props?: Record<string, unknown>
  /** The part's parent: a component (with its props) or an element's tag (`select`). */
  wrap?: { Component: Component<any> | string; props?: Record<string, unknown> }
  slot: string
  tag: string
  /** The part's own classes, before `class`. */
  className: string
}

/** The element with `data-slot="<slot>"`, or null. */
export function slot(name: string) {
  return document.querySelector<HTMLElement>(`[data-slot="${name}"]`)
}

/** A `children` snippet that renders `html`. */
export function content(html: string) {
  return createRawSnippet(() => ({ render: () => `<span>${html}</span>` }))
}

// A class no part's string has, so it shows that `class` reaches the element.
const EXTRA = 'mt-7'

/**
 * One test per part: it renders the element its `data-slot` names, with its shared class string
 * and `class` merged after it by `cn` (the Svelte twin of test/react/parts.tsx).
 */
export function itRendersParts(rows: PartRow[]) {
  it.each(rows)(
    '$name renders <$tag data-slot="$slot"> with its classes and class last',
    async ({ Component, props, wrap, slot: name, tag, className }) => {
      const inner = { ...props, class: EXTRA }
      await (wrap
        ? mountGroup(wrap.Component, wrap.props ?? {}, [{ Component, props: inner }])
        : mount(Component, inner))
      const part = slot(name)!
      expect(part.tagName.toLowerCase()).toBe(tag)
      expect(part.getAttribute('class')).toBe(cn(className, EXTRA))
      expect(part.classList).toContain(EXTRA)
    },
  )
}
