import { Component } from '@angular/core'
import { afterEach, expect, it, vi } from 'vitest'
import { ChartContainer } from '../../angular/chart/chart.ts'
import { flush, render, unmountAll } from './render.ts'

const gate = vi.hoisted(() => {
  let open = () => {}
  const opened = new Promise<void>((resolve) => {
    open = resolve
  })
  return { open: () => open(), opened }
})
vi.mock('../../angular/chart/chart-unovis.client', async (importOriginal) => {
  await gate.opened
  return importOriginal()
})

afterEach(unmountAll)

const chart = () => document.querySelector<HTMLElement>('[data-slot="chart"]')!

@Component({
  imports: [ChartContainer],
  template: `<div uiChartContainer [config]="config" [data]="data" index="month"></div>`,
})
class Chart {
  readonly config = { desktop: { label: 'Desktop', color: 'var(--chart-1)' } }
  readonly data = [{ month: 'January', desktop: 186 }]
}

it('draws the plot after mount, data-state going from loading to ready', async () => {
  await render(Chart)
  expect(chart().getAttribute('data-state')).toBe('loading')
  expect(chart().querySelector('svg')).toBeNull()
  gate.open()
  await vi.waitFor(async () => {
    await flush()
    expect(chart().getAttribute('data-state')).toBe('ready')
    expect(chart().querySelector('svg')).not.toBeNull()
  })
})
