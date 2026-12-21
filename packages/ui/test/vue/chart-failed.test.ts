import { h } from 'vue'
import { afterEach, expect, it, vi } from 'vitest'
import { ChartContainer } from '../../vue/chart'
import { unmountAll } from './mount.ts'
import { render } from './parts.ts'

vi.mock('../../vue/chart/chart-unovis.client', () => {
  throw new Error('offline')
})

afterEach(() => {
  unmountAll()
  vi.unstubAllGlobals()
})

const config = { desktop: { label: 'Desktop', color: 'var(--chart-1)' } }
const data = [{ month: 'January', desktop: 186 }]
const charts = () => [...document.querySelectorAll<HTMLElement>('[data-slot="chart"]')]
const states = () => charts().map((chart) => chart.getAttribute('data-state'))
const element = (onLoadError?: (error: unknown) => void) => () =>
  h(ChartContainer, { config, data, index: 'month', onLoadError })

it('sets data-state failed and calls onLoadError, or reportError, without retrying', async () => {
  const onLoadError = vi.fn()
  await render(element(onLoadError))
  await vi.waitFor(() => expect(states()).toEqual(['failed']))
  expect(onLoadError).toHaveBeenCalledTimes(1)
  expect(onLoadError).toHaveBeenCalledWith(expect.any(Error))

  // The second chart gets the same rejected load: nothing is imported again.
  const report = vi.fn()
  vi.stubGlobal('reportError', report)
  await render(element())
  await vi.waitFor(() => expect(states()).toEqual(['failed', 'failed']))
  expect(report).toHaveBeenCalledWith(onLoadError.mock.calls[0]![0])
})
