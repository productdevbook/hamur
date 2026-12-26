import { expect } from 'vitest'
import { slot } from '../react/parts.tsx'

export function expectScrollable(name: string) {
  const panel = slot(name + '-content')!
  expect(panel.clientHeight).toBeGreaterThan(0)
  expect(panel.clientHeight).toBeLessThanOrEqual(window.innerHeight)
  expect(panel.scrollHeight).toBeGreaterThan(panel.clientHeight)
  expect(getComputedStyle(panel).overflowY).toMatch(/auto|scroll/)
  panel.scrollTop = panel.scrollHeight
  const last = panel.lastElementChild!.getBoundingClientRect()
  expect(last.bottom).toBeLessThanOrEqual(panel.getBoundingClientRect().bottom + 1)
}
