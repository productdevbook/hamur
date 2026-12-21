import { Component } from '@angular/core'
import { afterEach, expect, it, vi } from 'vitest'
import { ChartContainer } from '../../angular/chart/chart.ts'
import { flush, render, unmountAll } from './render.ts'

vi.mock('../../angular/chart/chart-unovis.client', () => {
  throw new Error('offline')
})

afterEach(() => {
  unmountAll()
  vi.unstubAllGlobals()
})

const charts = () => [...document.querySelectorAll<HTMLElement>('[data-slot="chart"]')]
const states = () => charts().map((chart) => chart.getAttribute('data-state'))

const onLoadError = vi.fn()

@Component({
  imports: [ChartContainer],
  template: `<div
    uiChartContainer
    [config]="config"
    [data]="data"
    index="month"
    [onLoadError]="onLoadError"
  ></div>`,
})
class Handled {
  readonly config = { desktop: { label: 'Desktop', color: 'var(--chart-1)' } }
  readonly data = [{ month: 'January', desktop: 186 }]
  readonly onLoadError = onLoadError
}

@Component({
  imports: [ChartContainer],
  template: `<div uiChartContainer [config]="config" [data]="data" index="month"></div>`,
})
class Chart {
  readonly config = { desktop: { label: 'Desktop', color: 'var(--chart-1)' } }
  readonly data = [{ month: 'January', desktop: 186 }]
}

it('sets data-state failed and calls onLoadError, or reportError, without retrying', async () => {
  await render(Handled)
  await vi.waitFor(async () => {
    await flush()
    expect(states()).toEqual(['failed'])
  })
  expect(onLoadError).toHaveBeenCalledTimes(1)
  expect(onLoadError).toHaveBeenCalledWith(expect.any(Error))

  // The second chart gets the same rejected load: nothing is imported again.
  const report = vi.fn()
  vi.stubGlobal('reportError', report)
  await render(Chart)
  await vi.waitFor(async () => {
    await flush()
    expect(states()).toEqual(['failed', 'failed'])
  })
  expect(report).toHaveBeenCalledWith(onLoadError.mock.calls[0]![0])
})
