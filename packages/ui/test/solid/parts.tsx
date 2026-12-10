import type { Component } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { expect, it } from 'vitest'
import { cn } from '../../styles/utils.ts'
import { render } from './render.tsx'

/** A styled part rendered alone (or inside `wrap`), with the class string it should carry. */
export interface PartRow {
  name: string
  Component: Component<any>
  props?: Record<string, unknown>
  wrap?: (child: () => JSX.Element) => JSX.Element
  slot: string
  tag: string
  /** The part's own classes, before `class`. */
  className: string
}

/** The element with `data-slot="<slot>"`, or null. */
export function slot(name: string) {
  return document.querySelector<HTMLElement>(`[data-slot="${name}"]`)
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
      const element = () => <Component {...props} class={EXTRA} />
      await render(() => (wrap ? wrap(element) : element()))
      const part = slot(name)!
      expect(part.tagName.toLowerCase()).toBe(tag)
      expect(part.getAttribute('class')).toBe(cn(className, EXTRA))
      expect(part.classList).toContain(EXTRA)
    },
  )
}
