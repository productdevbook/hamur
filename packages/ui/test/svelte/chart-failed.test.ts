import { afterEach, expect, it, vi } from 'vitest'
import ChartLoadFixture from './fixtures/ChartLoadFixture.svelte'
import { mount, unmountAll } from './mount.ts'

vi.mock('../../svelte/chart/chart-unovis.client', () => {
  throw new Error('offline')
})

afterEach(() => {
  unmountAll()
  vi.unstubAllGlobals()
})

const charts = () => [...document.querySelectorAll<HTMLElement>('[data-slot="chart"]')]
const states = () => charts().map((chart) => chart.getAttribute('data-state'))

it('sets data-state failed and calls onLoadError, or reportError, without retrying', async () => {
  const onLoadError = vi.fn()
  await mount(ChartLoadFixture, { onLoadError })
  await vi.waitFor(() => expect(states()).toEqual(['failed']))
  expect(onLoadError).toHaveBeenCalledTimes(1)
  expect(onLoadError).toHaveBeenCalledWith(expect.any(Error))

  // The second chart gets the same rejected load: nothing is imported again.
  const report = vi.fn()
  vi.stubGlobal('reportError', report)
  await mount(ChartLoadFixture)
  await vi.waitFor(() => expect(states()).toEqual(['failed', 'failed']))
  expect(report).toHaveBeenCalledWith(onLoadError.mock.calls[0]![0])
})
