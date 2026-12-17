import { expect } from 'vitest'
import * as styles from '../styles/json-tree-view.ts'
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

export const value = { name: 'Ada', roles: ['admin'], manager: null }

export function expectJsonTreeView(extraClass: string) {
  expect(classesOf(slot('json-tree-view'))).toEqual(
    expectedClass(cn(styles.jsonTreeViewClassName, extraClass)),
  )
  expect(classesOf(slot('json-tree-view-item'))).toEqual(
    expectedClass(styles.jsonTreeViewItemClassName),
  )
  const [root, , child] = all('json-tree-view-item-content')
  expect(classesOf(root)).toEqual(expectedClass(styles.jsonTreeViewItemContentClassName))
  expect(root.style.getPropertyValue('--tree-item-level')).toBe('1')
  expect(child.style.getPropertyValue('--tree-item-level')).toBe('2')
  expect(classesOf(slot('json-tree-view-group'))).toEqual(
    expectedClass(styles.jsonTreeViewGroupClassName),
  )
}

export function expectTypes() {
  const keys = all('json-tree-view-key')
  expect(classesOf(keys[0])).toEqual(expectedClass(styles.jsonTreeViewKeyClassName))
  expect(keys.map((key) => key.textContent)).toContain('name')
  const values = all('json-tree-view-value')
  const string = values.find((element) => element.getAttribute('data-type') === 'string')!
  expect(string.textContent).toBe('"Ada"')
  expect(classesOf(string)).toEqual(expectedClass(styles.jsonTreeViewValueClassName))
  const empty = values.find((element) => element.getAttribute('data-type') === 'null')!
  expect(empty.textContent).toBe('null')
  const count = all('json-tree-view-count')[0]
  expect(classesOf(count)).toEqual(expectedClass(styles.jsonTreeViewCountClassName))
  expect(count.textContent).toBe('1 item')
}

export async function expectToggle(interact: (action: () => void) => Promise<void>) {
  const toggle = all('json-tree-view-item-toggle')[1]
  expect(classesOf(toggle)).toEqual(expectedClass(styles.jsonTreeViewItemToggleClassName))
  expect(toggle.getAttribute('aria-hidden')).toBe('true')
  expect(toggle.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true')
  expect(toggle.hasAttribute('data-expanded')).toBe(true)
  await interact(() => toggle.click())
  expect(toggle.hasAttribute('data-expanded')).toBe(false)
  expect(all('json-tree-view-item-content')).toHaveLength(3)
}
