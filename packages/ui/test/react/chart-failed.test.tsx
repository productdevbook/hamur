import { act } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { ChartContainer } from '../../react/chart.tsx'
import { cleanup, render } from './render.tsx'

vi.mock('../../react/chart-unovis.client', () => {
  throw new Error('offline')
})

afterEach(async () => {
  await cleanup()
  vi.unstubAllGlobals()
})

const config = { desktop: { label: 'Desktop', color: 'var(--chart-1)' } }
const data = [{ month: 'January', desktop: 186 }]
const charts = () => [...document.querySelectorAll<HTMLElement>('[data-slot="chart"]')]
const states = () => charts().map((chart) => chart.getAttribute('data-state'))
const element = (onLoadError?: (error: unknown) => void) => (
  <ChartContainer config={config} data={data} index="month" onLoadError={onLoadError} />
)
/** Lets the load settle and React render what follows. */
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 50)))

it('sets data-state failed and calls onLoadError, or reportError, without retrying', async () => {
  const onLoadError = vi.fn()
  await render(element(onLoadError))
  await vi.waitFor(async () => {
    await settle()
    expect(states()).toEqual(['failed'])
  })
  expect(onLoadError).toHaveBeenCalledTimes(1)
  expect(onLoadError).toHaveBeenCalledWith(expect.any(Error))

  // The second chart gets the same rejected load: nothing is imported again.
  const report = vi.fn()
  vi.stubGlobal('reportError', report)
  await render(element())
  await vi.waitFor(async () => {
    await settle()
    expect(states()).toEqual(['failed', 'failed'])
  })
  expect(report).toHaveBeenCalledWith(onLoadError.mock.calls[0]![0])
})
