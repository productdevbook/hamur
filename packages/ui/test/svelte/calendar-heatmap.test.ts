import { afterEach, describe, it } from 'vitest'
import {
  expectCalendarHeatmap,
  expectCells,
  expectLegend,
  expectSelect,
} from '../calendar-heatmap-fixture.ts'
import CalendarHeatmapFixture from './fixtures/CalendarHeatmapFixture.svelte'
import { interact, mount, unmountAll } from './mount.ts'

afterEach(unmountAll)

describe('CalendarHeatmap', () => {
  it('renders the grid, its headers and its caption with their classes', async () => {
    await mount(CalendarHeatmapFixture, { class: 'mt-7' })
    expectCalendarHeatmap('mt-7')
  })

  it('writes each day its level, its name and today', async () => {
    await mount(CalendarHeatmapFixture, { class: 'mt-7' })
    expectCells()
  })

  it('draws a legend item per level and an empty active day', async () => {
    await mount(CalendarHeatmapFixture, { class: 'mt-7' })
    expectLegend()
  })

  it('marks a day selected when it is pressed with selectionMode single', async () => {
    await mount(CalendarHeatmapFixture, { class: 'mt-7' })
    await expectSelect(interact)
  })
})
