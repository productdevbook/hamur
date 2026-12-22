import { act } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { ChartContainer } from '../../react/chart.tsx'
import { cleanup, render } from './render.tsx'

const gate = vi.hoisted(() => {
  let open = () => {}
  const opened = new Promise<void>((resolve) => {
    open = resolve
  })
  return { open: () => open(), opened }
})
vi.mock('../../react/chart-unovis.client', async (importOriginal) => {
  await gate.opened
  return importOriginal()
})

afterEach(cleanup)

const config = { desktop: { label: 'Desktop', color: 'var(--chart-1)' } }
const data = [{ month: 'January', desktop: 186 }]
const chart = () => document.querySelector<HTMLElement>('[data-slot="chart"]')!
const element = (onLoadError?: (error: unknown) => void) => (
  <ChartContainer config={config} data={data} index="month" onLoadError={onLoadError} />
)
/** Lets the load settle and React render what follows. */
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 50)))

it('draws the plot after mount, data-state going from loading to ready', async () => {
  await render(element())
  expect(chart().getAttribute('data-state')).toBe('loading')
  expect(chart().querySelector('svg')).toBeNull()
  gate.open()
  await vi.waitFor(async () => {
    await settle()
    expect(chart().getAttribute('data-state')).toBe('ready')
    expect(chart().querySelector('svg')).not.toBeNull()
  })
})
