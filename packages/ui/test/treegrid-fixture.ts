import { expect } from 'vitest'
import { buttonVariants } from '../styles/button.ts'
import * as styles from '../styles/treegrid.ts'
import { cn } from '../styles/utils.ts'

const sorted = (value: string) => [...new Set(value.split(/\s+/).filter(Boolean))].toSorted()

export const classesOf = (element: Element | null | undefined) =>
  sorted(element?.getAttribute('class') ?? '')

export const expectedClass = (value: string) => sorted(value)

export function slot(name: string) {
  return document.querySelector<HTMLElement>(`[data-slot="${name}"]`)!
}

export function all(name: string) {
  return [...document.querySelectorAll<HTMLElement>(`[data-slot="${name}"]`)]
}

export const items = ['src', 'readme']

const tree: Record<string, string[]> = { src: ['app', 'lib'] }

export const getItemChildren = (item: string) => tree[item]

const names: Record<string, string> = {
  src: 'src',
  app: 'app.ts',
  lib: 'lib.ts',
  readme: 'README.md',
}

export const itemToStringLabel = (item: string) => names[item]

export const sort = { column: 'name', direction: 'ascending' } as const

export function expectTreegrid(extraClass: string) {
  const table = slot('treegrid')
  expect(table.getAttribute('role')).toBe('treegrid')
  expect(classesOf(table)).toEqual(expectedClass(cn(styles.treegridClassName, extraClass)))
  expect(classesOf(slot('treegrid-caption'))).toEqual(
    expectedClass(styles.treegridCaptionClassName),
  )
  expect(classesOf(slot('treegrid-header'))).toEqual(expectedClass(styles.treegridHeaderClassName))
  expect(classesOf(slot('treegrid-body'))).toEqual(expectedClass(styles.treegridBodyClassName))
  const [headerRow, ...rows] = all('treegrid-row')
  expect(classesOf(headerRow)).toEqual(expectedClass(styles.treegridRowClassName))
  expect(rows).toHaveLength(4)
  expect(classesOf(all('treegrid-column-header')[0])).toEqual(
    expectedClass(styles.treegridColumnHeaderClassName),
  )
  const headers = all('treegrid-row-header')
  expect(classesOf(headers[0])).toEqual(expectedClass(styles.treegridRowHeaderClassName))
  expect(headers[0].style.getPropertyValue('--treegrid-row-level')).toBe('1')
  expect(headers[1].style.getPropertyValue('--treegrid-row-level')).toBe('2')
  expect(classesOf(slot('treegrid-cell'))).toEqual(expectedClass(styles.treegridCellClassName))
}

export function expectCheckboxes() {
  const [src, app, lib] = all('treegrid-row-checkbox')
  expect(src.getAttribute('role')).toBe('checkbox')
  expect(classesOf(src)).toEqual(expectedClass(styles.treegridCheckboxClassName))
  expect(src.hasAttribute('data-indeterminate')).toBe(true)
  expect(app.hasAttribute('data-checked')).toBe(true)
  expect(lib.hasAttribute('data-checked')).toBe(false)
  expect(lib.hasAttribute('data-indeterminate')).toBe(false)
  const selectAll = slot('treegrid-select-all-checkbox')
  expect(classesOf(selectAll)).toEqual(expectedClass(styles.treegridCheckboxClassName))
  expect(selectAll.hasAttribute('data-indeterminate')).toBe(true)
  const indicator = src.querySelector<HTMLElement>('[data-slot="treegrid-checkbox-indicator"]')!
  expect(classesOf(indicator)).toEqual(expectedClass(styles.treegridCheckboxIndicatorClassName))
  const [check, minus] = indicator.querySelectorAll('svg')
  expect(classesOf(check)).toEqual(expectedClass(styles.treegridCheckboxCheckClassName))
  expect(classesOf(minus)).toEqual(expectedClass(styles.treegridCheckboxMinusClassName))
  expect(check.querySelector('path')!.getAttribute('d')).toBe('M20 6 9 17l-5-5')
  expect(minus.querySelector('path')!.getAttribute('d')).toBe('M5 12h14')
}

export function expectSort() {
  const header = all('treegrid-column-header')[1]
  expect(header.getAttribute('aria-sort')).toBe('ascending')
  expect(header.getAttribute('data-sort-direction')).toBe('ascending')
  const trigger = slot('treegrid-sort-trigger')
  expect(classesOf(trigger)).toEqual(
    expectedClass(
      cn(buttonVariants({ variant: 'ghost', size: 'sm' }), styles.treegridSortTriggerClassName),
    ),
  )
  const indicator = slot('treegrid-sort-indicator')
  expect(classesOf(indicator)).toEqual(expectedClass(styles.treegridSortIndicatorClassName))
  const [unsorted, ascending, descending] = indicator.querySelectorAll('svg')
  expect(classesOf(unsorted)).toEqual(expectedClass(styles.treegridSortUnsortedClassName))
  expect(classesOf(ascending)).toEqual(expectedClass(styles.treegridSortAscendingClassName))
  expect(classesOf(descending)).toEqual(expectedClass(styles.treegridSortDescendingClassName))
}

export async function expectToggle(interact: (action: () => void) => Promise<void>) {
  const toggle = slot('treegrid-row-toggle')
  expect(classesOf(toggle)).toEqual(expectedClass(styles.treegridRowToggleClassName))
  expect(toggle.getAttribute('aria-hidden')).toBe('true')
  expect(toggle.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true')
  expect(toggle.hasAttribute('data-expanded')).toBe(true)
  expect(all('treegrid-row')).toHaveLength(5)
  await interact(() => toggle.click())
  expect(toggle.hasAttribute('data-expanded')).toBe(false)
  expect(all('treegrid-row')).toHaveLength(3)
}
