import { GroupedBar, Line, XYContainer } from '@unovis/ts'
import type { JSX } from '@solidjs/web'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '../../solid/chart.tsx'
import * as styles from '../../styles/chart.ts'
import { cn } from '../../styles/utils.ts'
import { registry } from '../../registry.ts'
import { buildRegistry } from '../../scripts/build-registry.ts'
import { slot } from './parts.tsx'
import { cleanup, interact, render, settle } from './render.tsx'

// jsdom only (`ui-solid` has no browser project): the layout checks of test/react/chart.test.tsx
// (each mark centred on its trigger, the tooltip above its column) run in React's Chromium project.

afterEach(cleanup)

type Datum = { month: string; desktop: number; mobile: number }

const data: Datum[] = [
  { month: 'January', desktop: 186, mobile: 80 },
  { month: 'February', desktop: 305, mobile: 200 },
  { month: 'March', desktop: 237, mobile: 120 },
  { month: 'April', desktop: 73, mobile: 190 },
]

const config = {
  desktop: { label: 'Desktop', color: 'var(--chart-1)' },
  mobile: { label: 'Mobile', color: 'var(--chart-2)' },
} satisfies ChartConfig

const x = (_: Datum, i: number) => i

function BarChart(props: { config?: ChartConfig; children?: JSX.Element }) {
  return (
    <ChartContainer
      config={props.config ?? config}
      data={data}
      index="month"
      style={{ width: '400px', height: '240px' }}
      components={[
        new GroupedBar<Datum>({
          x,
          y: [(d) => d.desktop, (d) => d.mobile],
          color: ['var(--color-desktop)', 'var(--color-mobile)'],
        }),
      ]}
    >
      <ChartTooltip content={ChartTooltipContent} />
      {props.children}
    </ChartContainer>
  )
}

function LineChart(props: { children?: JSX.Element }) {
  return (
    <ChartContainer
      config={{ desktop: config.desktop }}
      data={data}
      index="month"
      style={{ width: '400px', height: '240px' }}
      components={[new Line<Datum>({ x, y: (d) => d.desktop, color: 'var(--color-desktop)' })]}
    >
      <ChartTooltip
        cursor="line"
        content={(content) => <ChartTooltipContent {...content} indicator="line" />}
      />
      {props.children}
    </ChartContainer>
  )
}

/** Unovis loads after mount: waits until every chart on the page has it. */
async function renderChart(code: () => JSX.Element) {
  const container = await render(code)
  while (document.querySelector('[data-slot="chart"]:not([data-state="ready"])')) await settle()
  return container
}

function triggers() {
  return [...document.querySelectorAll<HTMLElement>('[data-slot="chart-tooltip-trigger"]')]
}

function hover(target: Element) {
  const box = target.getBoundingClientRect()
  const init = {
    bubbles: true,
    clientX: box.left + box.width / 2,
    clientY: box.top + box.height / 2,
  }
  target.dispatchEvent(new PointerEvent('pointerover', { ...init, pointerType: 'mouse' }))
  target.dispatchEvent(new PointerEvent('pointerenter', { ...init, pointerType: 'mouse' }))
  target.dispatchEvent(new MouseEvent('mouseover', init))
  target.dispatchEvent(new MouseEvent('mouseenter', init))
  target.dispatchEvent(new MouseEvent('mousemove', init))
}

/** Keyboard focus: a key press first, so the focus is focus-visible. */
async function focusByKeyboard(target: HTMLElement) {
  await interact(() => {
    document.body.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Tab' }))
    target.focus()
  })
}

function tooltipRows() {
  const content = slot('chart-tooltip-content')!
  return [...content.lastElementChild!.children].map((row) => row.textContent)
}

/** Every `--color-<key>` declaration of the chart's `<style>`, per theme block. */
function styleBlocks() {
  const css = document.querySelector('[data-slot="chart"] > style')?.textContent ?? ''
  return css
    .split('}')
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => block.replace(/\s+/g, ' '))
}

describe('ChartContainer', () => {
  it('writes each series colour as --color-<key>, for the light and the dark theme', async () => {
    await renderChart(() => (
      <BarChart
        config={{
          desktop: { label: 'Desktop', color: 'var(--chart-4)' },
          mobile: { label: 'Mobile', theme: { light: 'red', dark: 'blue' } },
          tablet: { label: 'Tablet' },
        }}
      />
    ))
    const chart = slot('chart')!
    const id = chart.getAttribute('data-chart')!
    expect(id).toMatch(/^chart-/)
    expect(chart.getAttribute('class')).toBe(styles.chartContainerClassName)
    expect(styleBlocks()).toEqual([
      `[data-chart=${id}] { --color-desktop: var(--chart-4); --color-mobile: red; --color-tablet: var(--chart-3);`,
      `.dark [data-chart=${id}] { --color-desktop: var(--chart-4); --color-mobile: blue; --color-tablet: var(--chart-3);`,
    ])
  })

  it('maps the Unovis default colours and axis colours to the theme tokens', async () => {
    await renderChart(() => <BarChart />)
    const classes = slot('chart')!.getAttribute('class')!.split(' ')
    for (let i = 0; i < 5; i += 1) {
      expect(classes).toContain(`[--vis-color${i}:var(--chart-${i + 1})]`)
    }
    expect(classes).toContain('[--vis-axis-tick-label-color:var(--muted-foreground)]')
  })

  it('renders a table view of every value, with the config labels as headers', async () => {
    await renderChart(() => <BarChart />)
    const table = slot('chart-table')!
    expect(table.tagName).toBe('TABLE')
    expect(table.getAttribute('class')).toBe(styles.chartTableClassName)
    const rows = [...table.querySelectorAll('tr')].map((row) =>
      [...row.children].map((cell) => cell.textContent),
    )
    expect(rows).toEqual([
      ['month', 'Desktop', 'Mobile'],
      ['January', '186', '80'],
      ['February', '305', '200'],
      ['March', '237', '120'],
      ['April', '73', '190'],
    ])
    expect(table.querySelector('tbody th')!.getAttribute('scope')).toBe('row')
  })
})

describe('ChartLegend', () => {
  it('is added below the plot for two series, one item per series in the series colour', async () => {
    await renderChart(() => <BarChart />)
    const legend = slot('chart-legend-content')!
    expect(legend.getAttribute('class')).toBe(
      cn(styles.chartLegendContentClassName, styles.chartLegendContentBottomClassName),
    )
    expect([...legend.children].map((item) => item.textContent)).toEqual(['Desktop', 'Mobile'])
    const indicators = legend.querySelectorAll<HTMLElement>('[data-slot="chart-legend-indicator"]')
    expect([...indicators].map((indicator) => indicator.style.backgroundColor)).toEqual([
      'var(--color-desktop)',
      'var(--color-mobile)',
    ])
    // A sibling of the plot, after it, not inside the Unovis container.
    expect(legend.parentElement).toBe(slot('chart'))
    expect(legend.previousElementSibling!.getAttribute('class')).toBe(styles.chartPlotClassName)
  })

  it('is not rendered for one series, even when the chart asks for one', async () => {
    await renderChart(() => (
      <LineChart>
        <ChartLegend content={ChartLegendContent} />
      </LineChart>
    ))
    expect(slot('chart')).not.toBe(null)
    expect(slot('chart-legend-content')).toBe(null)
  })

  it('takes the ChartLegend child in place of the default, above the plot with verticalAlign="top"', async () => {
    await renderChart(() => (
      <BarChart>
        <ChartLegend
          verticalAlign="top"
          content={(content) => <ChartLegendContent {...content} class="mt-7" />}
        />
      </BarChart>
    ))
    const legends = document.querySelectorAll('[data-slot="chart-legend-content"]')
    expect(legends.length).toBe(1)
    expect(legends[0].getAttribute('class')).toBe(
      cn(styles.chartLegendContentClassName, styles.chartLegendContentTopClassName, 'mt-7'),
    )
  })
})

describe('ChartTooltip', () => {
  it('lays one trigger per datum over the plot area, a toolbar with one tab stop', async () => {
    await renderChart(() => <BarChart />)
    const layer = slot('chart-tooltip')!
    expect(layer.getAttribute('role')).toBe('toolbar')
    // Chromium writes `0px` for the `0` it was given.
    expect(layer.style.gridTemplateColumns.replace('0px', '0')).toBe('repeat(4, minmax(0, 1fr))')
    expect([layer.style.top, layer.style.right, layer.style.bottom, layer.style.left]).toEqual([
      '8px',
      '12px',
      '24px',
      '40px',
    ])
    expect(triggers().map((trigger) => trigger.getAttribute('aria-label'))).toEqual([
      'January, Desktop 186, Mobile 80',
      'February, Desktop 305, Mobile 200',
      'March, Desktop 237, Mobile 120',
      'April, Desktop 73, Mobile 190',
    ])
    expect(triggers().map((trigger) => trigger.tabIndex)).toEqual([0, -1, -1, -1])
    expect(triggers()[0].getAttribute('class')).toBe(
      cn(styles.chartTooltipTriggerClassName, styles.chartTooltipCursorBandClassName),
    )
  })

  it('opens on hover with the datum label and every series at that x', async () => {
    await renderChart(() => <BarChart />)
    expect(slot('chart-tooltip-content')).toBe(null)
    await interact(() => hover(triggers()[1]))
    const content = slot('chart-tooltip-content')!
    expect(content.getAttribute('class')).toBe(styles.chartTooltipContentClassName)
    expect(content.firstElementChild!.textContent).toBe('February')
    expect(tooltipRows()).toEqual(['Desktop305', 'Mobile200'])
    const indicators = content.querySelectorAll<HTMLElement>(
      '[data-slot="chart-tooltip-indicator"]',
    )
    expect(
      [...indicators].map((indicator) => indicator.style.getPropertyValue('--color-bg')),
    ).toEqual(['var(--color-desktop)', 'var(--color-mobile)'])
    expect(triggers()[1].hasAttribute('data-popup-open')).toBe(true)
  })

  it('opens on keyboard focus, and the arrow keys move it to the next datum', async () => {
    await renderChart(() => <BarChart />)
    expect(slot('chart-tooltip-content')).toBe(null)
    await focusByKeyboard(triggers()[0])
    expect(slot('chart-tooltip-content')!.firstElementChild!.textContent).toBe('January')
    expect(tooltipRows()).toEqual(['Desktop186', 'Mobile80'])
    await interact(() => {
      triggers()[0].dispatchEvent(
        new KeyboardEvent('keydown', { bubbles: true, key: 'ArrowRight' }),
      )
    })
    expect(document.activeElement).toBe(triggers()[1])
    expect(slot('chart-tooltip-content')!.firstElementChild!.textContent).toBe('February')
  })

  it('nests the label beside the value for one series with indicator="line"', async () => {
    await renderChart(() => <LineChart />)
    await interact(() => hover(triggers()[2]))
    const content = slot('chart-tooltip-content')!
    // No label row of its own: the one row holds the label, the name and the value.
    expect(content.children.length).toBe(1)
    expect(tooltipRows()).toEqual(['MarchDesktop237'])
    expect(triggers()[2].getAttribute('class')).toBe(
      cn(styles.chartTooltipTriggerClassName, styles.chartTooltipCursorLineClassName),
    )
  })
})

/** Lets Unovis's animation frames draw the marks (jsdom has no size, so they are 0 wide). */
async function draw() {
  await new Promise((resolve) => setTimeout(resolve, 300))
}

describe('Unovis marks', () => {
  it('draws a bar chart into the plot, a group per datum and a bar per series in its colour', async () => {
    await renderChart(() => <BarChart />)
    await draw()
    const plot = slot('chart-tooltip')!.parentElement!
    expect(plot.getAttribute('class')).toBe(styles.chartPlotClassName)
    const svg = plot.querySelector(':scope > svg')!
    expect(svg.querySelectorAll(`.${GroupedBar.selectors.barGroup}`).length).toBe(4)
    const bars = [...svg.querySelectorAll<SVGPathElement>(`.${GroupedBar.selectors.bar}`)]
    expect(bars.map((bar) => bar.style.fill)).toEqual(
      data.flatMap(() => ['var(--color-desktop)', 'var(--color-mobile)']),
    )
    // The plot is inset by the margin the tooltip layer leaves out.
    expect(svg.querySelector(`.${GroupedBar.selectors.root}`)!.getAttribute('transform')).toBe(
      'translate(40,8)',
    )
    expect(svg.querySelector(`.${Line.selectors.line}`)).toBe(null)
  })

  it('draws a line chart into the plot, one path in the series colour', async () => {
    await renderChart(() => <LineChart />)
    await draw()
    const svg = slot('chart-tooltip')!.parentElement!.querySelector(':scope > svg')!
    const paths = svg.querySelectorAll(`.${Line.selectors.linePath}`)
    expect(paths.length).toBe(1)
    expect(paths[0].getAttribute('stroke')).toBe('var(--color-desktop)')
    expect(paths[0].getAttribute('d')).toMatch(/^M/)
    expect(svg.querySelector(`.${GroupedBar.selectors.bar}`)).toBe(null)
  })

  it('gives Unovis the fixed margin, no auto margin and one column of the x range per datum', async () => {
    const update = vi.spyOn(XYContainer.prototype, 'updateContainer')
    await renderChart(() => <BarChart />)
    expect(update.mock.calls[0][0]).toMatchObject({
      margin: { top: 8, right: 12, bottom: 24, left: 40 },
      autoMargin: false,
      xDomain: [-0.5, 3.5],
    })
    update.mockRestore()
  })

  it('destroys the Unovis container with the chart', async () => {
    const destroy = vi.spyOn(XYContainer.prototype, 'destroy')
    await renderChart(() => <BarChart />)
    expect(slot('chart')!.querySelector('svg')).not.toBe(null)
    expect(destroy).not.toHaveBeenCalled()
    await cleanup()
    expect(destroy).toHaveBeenCalledTimes(1)
    destroy.mockRestore()
  })
})

describe('the emitted chart item', () => {
  const item = buildRegistry({ entries: registry }).items.solid!.chart

  it('pins Unovis and imports Base UI’s Toolbar and Tooltip', () => {
    expect(item.dependencies).toEqual(['@hamur/ui-core', '@hamur/ui-solid', '@unovis/ts@1.7.1'])
    const content = item.files![0].content
    expect(content).toContain("from '@hamur/ui-solid/tooltip'")
    expect(content).toContain("from '@hamur/ui-solid/toolbar'")
    expect(content).toContain(`const chartPlotClassName = '${styles.chartPlotClassName}'`)
    expect(content).not.toContain('../styles/')
  })
})
