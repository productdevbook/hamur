import { h, nextTick } from 'vue'
import type { Component, VNode } from 'vue'
import { expect, it } from 'vitest'
import { cn } from '../../styles/utils.ts'
import { mount } from './mount.ts'

/** A styled part rendered alone (or inside `wrap`), with the class string it should carry. */
export interface PartRow {
  name: string
  Component: Component
  props?: Record<string, unknown>
  wrap?: (child: VNode) => VNode
  slot: string
  tag: string
  /** The part's own classes, before `class`. */
  className: string
}

/** The element with `data-slot="<slot>"`, or null. */
export function slot(name: string) {
  return document.querySelector<HTMLElement>(`[data-slot="${name}"]`)
}

/** Mounts `render` and waits for Vue to render it. */
export async function render(content: () => VNode | VNode[]) {
  const host = mount(content)
  await nextTick()
  return host
}

// A class no part's string has, so it shows that `class` reaches the element.
const EXTRA = 'mt-7'

/**
 * One test per part: it renders the element its `data-slot` names, with its shared class string
 * and `class` merged after it by `cn`.
 */
export function itRendersParts(rows: PartRow[]) {
  it.each(rows)(
    '$name renders <$tag data-slot="$slot"> with its classes and class last',
    async ({ Component, props, wrap, slot: name, tag, className }) => {
      await render(() => {
        const element = h(Component, { ...props, class: EXTRA })
        return wrap ? wrap(element) : element
      })
      const part = slot(name)!
      expect(part.tagName.toLowerCase()).toBe(tag)
      expect(part.getAttribute('class')).toBe(cn(className, EXTRA))
      expect(part.classList).toContain(EXTRA)
    },
  )
}
