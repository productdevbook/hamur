import { Component } from '@angular/core'
import type { Type } from '@angular/core'
import { expect, it } from 'vitest'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { render } from './render.ts'

/** A class no part's string has, so it shows that `class` reaches the element. */
export const EXTRA = 'mt-7'

/** A styled part in a template that writes `class="mt-7"` on it, with its own class string. */
export interface PartRow {
  name: string
  imports: Type<unknown>[]
  template: string
  slot: string
  tag: string
  /** The part's own classes, before `class`. */
  className: string
}

/** The element with `data-slot="<name>"`, or null. */
export function slot(name: string) {
  return document.querySelector<HTMLElement>(`[data-slot="${name}"]`)
}

/**
 * A host component compiled just in time, for templates that differ per test row (`ngc` cannot
 * read a decorator whose arguments are not literals, so `Component` is called directly).
 */
export function host(imports: Type<unknown>[], template: string): Type<object> {
  // A selector of its own, so Angular does not see two hosts as one (NG0912).
  hosts += 1
  return Component({ selector: `ui-host-${hosts}`, imports, template })(class {}) as Type<object>
}

let hosts = 0

export async function renderTemplate(imports: Type<unknown>[], template: string) {
  return render(host(imports, template))
}

/**
 * One test per part, as `test/react/parts.tsx`: the element its `data-slot` names, with its
 * shared class string and `class` merged after it by `cn`. The row's `class="mt-7"` is bound
 * (`[class]="'mt-7'"`): Angular writes a static class attribute itself, so only a bound one shows
 * that the part merges `class` (a bound class goes to the `class` input alone). Angular writes the
 * classes one by one, so the sets are compared (`classes.ts`).
 */
export function itRendersParts(rows: PartRow[]) {
  it.each(rows)(
    '$name renders <$tag data-slot="$slot"> with its classes and class last',
    async ({ imports, template, slot: name, tag, className }) => {
      expect(template).toContain(`class="${EXTRA}"`)
      await renderTemplate(imports, template.replace(`class="${EXTRA}"`, `[class]="'${EXTRA}'"`))
      const part = slot(name)!
      expect(part.tagName.toLowerCase()).toBe(tag)
      expect(classes(part)).toEqual(classesOf(cn(className, EXTRA)))
      expect(part.classList).toContain(EXTRA)
    },
  )
}
