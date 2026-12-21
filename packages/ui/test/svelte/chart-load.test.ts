import { afterEach, expect, it, vi } from 'vitest'
import ChartLoadFixture from './fixtures/ChartLoadFixture.svelte'
import { mount, unmountAll } from './mount.ts'

const gate = vi.hoisted(() => {
  let open = () => {}
  const opened = new Promise<void>((resolve) => {
    open = resolve
  })
  return { open: () => open(), opened }
})
vi.mock('../../svelte/chart/chart-unovis.client', async (importOriginal) => {
  await gate.opened
  return importOriginal()
})

afterEach(unmountAll)

const chart = () => document.querySelector<HTMLElement>('[data-slot="chart"]')!

it('draws the plot after mount, data-state going from loading to ready', async () => {
  await mount(ChartLoadFixture)
  expect(chart().getAttribute('data-state')).toBe('loading')
  expect(chart().querySelector('svg')).toBeNull()
  gate.open()
  await vi.waitFor(() => {
    expect(chart().getAttribute('data-state')).toBe('ready')
    expect(chart().querySelector('svg')).not.toBeNull()
  })
})
