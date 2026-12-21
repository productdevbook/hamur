import { h } from 'vue'
import { afterEach, expect, it, vi } from 'vitest'
import { ChartContainer } from '../../vue/chart'
import { unmountAll } from './mount.ts'
import { render } from './parts.ts'

const gate = vi.hoisted(() => {
  let open = () => {}
  const opened = new Promise<void>((resolve) => {
    open = resolve
  })
  return { open: () => open(), opened }
})
// As test/vue/chart.test.ts: jsdom has no ResizeObserver.
vi.hoisted(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
})
vi.mock('../../vue/chart/chart-unovis.client', async (importOriginal) => {
  await gate.opened
  return importOriginal()
})

afterEach(unmountAll)

const config = { desktop: { label: 'Desktop', color: 'var(--chart-1)' } }
const data = [{ month: 'January', desktop: 186 }]
const chart = () => document.querySelector<HTMLElement>('[data-slot="chart"]')!
const element = (onLoadError?: (error: unknown) => void) => () =>
  h(ChartContainer, { config, data, index: 'month', onLoadError })

it('draws the plot after mount, data-state going from loading to ready', async () => {
  await render(element())
  expect(chart().getAttribute('data-state')).toBe('loading')
  expect(chart().querySelector('svg')).toBeNull()
  gate.open()
  await vi.waitFor(() => {
    expect(chart().getAttribute('data-state')).toBe('ready')
    expect(chart().querySelector('svg')).not.toBeNull()
  })
})
