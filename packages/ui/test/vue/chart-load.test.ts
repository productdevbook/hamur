import { VisAxis, VisGroupedBar } from '@unovis/vue'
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
// As test/vue/chart.test.ts: jsdom has no ResizeObserver. Nor does it measure SVG text, which the
// axis does when it draws.
vi.hoisted(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  Object.assign(SVGElement.prototype, { getComputedTextLength: () => 0 })
})
vi.mock('../../vue/chart/chart-unovis.client', async (importOriginal) => {
  await gate.opened
  return importOriginal()
})

afterEach(unmountAll)

const config = { desktop: { label: 'Desktop', color: 'var(--chart-1)' } }
const data = [{ month: 'January', desktop: 186 }]
const chart = () => document.querySelector<HTMLElement>('[data-slot="chart"]')!
type Datum = (typeof data)[number]
const x = (_: Datum, i: number) => i
const element = () => () =>
  h(
    ChartContainer,
    { config, data, index: 'month' },
    {
      default: () => [
        h(VisGroupedBar<Datum>, { x, y: [(d: Datum) => d.desktop] }),
        h(VisAxis<Datum>, { type: 'x' }),
      ],
    },
  )

it('draws the plot after mount, data-state going from loading to ready', async () => {
  await render(element())
  expect(chart().getAttribute('data-state')).toBe('loading')
  expect(chart().querySelector('svg')).toBeNull()
  const plot = chart().querySelector('[data-vis-xy-container]')!
  expect(plot.innerHTML).toContain('<div data-vis-component=""></div><div data-vis-axis=""></div>')
  gate.open()
  await vi.waitFor(() => {
    expect(chart().getAttribute('data-state')).toBe('ready')
    expect(chart().querySelector('svg')).not.toBeNull()
  })
})
