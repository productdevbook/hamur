import { Component, signal, ViewChild, type Type } from '@angular/core'
import { GroupedBar, Line } from '@unovis/ts'
import { afterEach, describe, expect, it } from 'vitest'
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '../../angular/chart/chart.ts'
import * as styles from '../../styles/chart.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { slot } from './parts.ts'
import { flush, render, unmountAll } from './render.ts'

// jsdom, as test/react/chart.test.tsx runs there: Unovis starts on the plot, which has no size,
// and draws nothing; the tests read the container's own markup and the Base UI tooltip layer.

afterEach(unmountAll)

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

const imports = [
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
]

/** A bar chart of two series, `children` after its tooltip. */
let charts = 0

function barChart(children = '') {
  class BarChart {
    readonly config = signal<ChartConfig>(config)
    readonly data = signal<Datum[]>(data)
    /** Set by the `ViewChild` below. */
    declare query?: ChartContainer
    readonly container = () => this.query!
    readonly marks = [
      new GroupedBar<Datum>({
        x: (_, i) => i,
        y: [(d) => d.desktop, (d) => d.mobile],
        color: ['var(--color-desktop)', 'var(--color-mobile)'],
      }),
    ]
  }
  // Called rather than written as a decorator: the selector and template are built at run time,
  // which `ngc` (`bun run check`) cannot read from a decorator (NG1010). So the container is a
  // `ViewChild` called on the prototype: a signal query (`viewChild`) needs the decorator compiled.
  ViewChild(ChartContainer)(BarChart.prototype, 'query')
  Component({
    selector: `bar-chart-${(charts += 1)}`,
    imports,
    template: `<div
      uiChartContainer
      [config]="config()"
      [data]="data()"
      index="month"
      [components]="marks"
      style="width: 400px; height: 240px"
    >
      <div uiChartTooltip><div uiChartTooltipContent></div></div>
      ${children}
    </div>`,
  })(BarChart)
  return BarChart
}

/** A line chart of one series, `children` after its tooltip. */
function lineChart(children = '') {
  class LineChart {
    readonly config: ChartConfig = { desktop: config.desktop }
    readonly data = data
    declare query?: ChartContainer
    readonly container = () => this.query!
    readonly marks = [
      new Line<Datum>({ x: (_, i) => i, y: (d) => d.desktop, color: 'var(--color-desktop)' }),
    ]
  }
  ViewChild(ChartContainer)(LineChart.prototype, 'query')
  Component({
    selector: `line-chart-${(charts += 1)}`,
    imports,
    template: `<div
      uiChartContainer
      [config]="config"
      [data]="data"
      index="month"
      [components]="marks"
      style="width: 400px; height: 240px"
    >
      <div uiChartTooltip cursor="line"><div uiChartTooltipContent indicator="line"></div></div>
      ${children}
    </div>`,
  })(LineChart)
  return LineChart
}

/** Unovis loads after the first render: waits until every chart on the page has it. */
async function renderChart<T>(component: Type<T>) {
  const rendered = await render(component)
  while (document.querySelector('[data-slot="chart"]:not([data-state="ready"])')) {
    await new Promise((resolve) => setTimeout(resolve, 10))
    await flush()
  }
  await flush()
  return rendered
}

function triggers() {
  return [...document.querySelectorAll<HTMLElement>('[data-slot="chart-tooltip-trigger"]')]
}

function hover(target: Element) {
  const init = { bubbles: true, clientX: 5, clientY: 5 }
  target.dispatchEvent(new PointerEvent('pointerover', { ...init, pointerType: 'mouse' }))
  target.dispatchEvent(new PointerEvent('pointerenter', { ...init, pointerType: 'mouse' }))
  target.dispatchEvent(new MouseEvent('mouseover', init))
  target.dispatchEvent(new MouseEvent('mouseenter', init))
  target.dispatchEvent(new MouseEvent('mousemove', init))
}

function unhover(target: Element) {
  const init = { bubbles: true, clientX: 500, clientY: 500 }
  target.dispatchEvent(new PointerEvent('pointerout', { ...init, pointerType: 'mouse' }))
  target.dispatchEvent(new PointerEvent('pointerleave', { ...init, pointerType: 'mouse' }))
  target.dispatchEvent(new MouseEvent('mouseout', init))
  target.dispatchEvent(new MouseEvent('mouseleave', init))
}

async function interact(action: () => void) {
  action()
  for (let i = 0; i < 3; i += 1) {
    await flush()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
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
  const css = slot('chart')!.querySelector('style')?.textContent ?? ''
  return css
    .split('}')
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => block.replace(/\s+/g, ' '))
}

describe('ChartContainer', () => {
  it('writes each series colour as --color-<key>, for the light and the dark theme', async () => {
    const { component } = await renderChart(barChart())
    component.config.set({
      desktop: { label: 'Desktop', color: 'var(--chart-4)' },
      mobile: { label: 'Mobile', theme: { light: 'red', dark: 'blue' } },
      tablet: { label: 'Tablet' },
    })
    await flush()
    const chart = slot('chart')!
    const id = chart.getAttribute('data-chart')!
    expect(id).toMatch(/^chart-/)
    expect(classes(chart)).toEqual(classesOf(styles.chartContainerClassName))
    // One `<style>`: the one for the first config went with it.
    expect(chart.querySelectorAll('style').length).toBe(1)
    expect(styleBlocks()).toEqual([
      `[data-chart=${id}] { --color-desktop: var(--chart-4); --color-mobile: red; --color-tablet: var(--chart-3);`,
      `.dark [data-chart=${id}] { --color-desktop: var(--chart-4); --color-mobile: blue; --color-tablet: var(--chart-3);`,
    ])
  })

  it('maps the Unovis default colours and axis colours to the theme tokens', async () => {
    await renderChart(barChart())
    const chartClasses = classes(slot('chart')!)
    for (let i = 0; i < 5; i += 1) {
      expect(chartClasses).toContain(`[--vis-color${i}:var(--chart-${i + 1})]`)
    }
    expect(chartClasses).toContain('[--vis-axis-tick-label-color:var(--muted-foreground)]')
  })

  it('starts Unovis on the plot with the bars, the fixed margin and the x range of the data', async () => {
    const { host, component } = await renderChart(barChart())
    const plot = slot('chart')!.children[1] as HTMLElement
    expect(classes(plot)).toEqual(classesOf(styles.chartPlotClassName))
    // Unovis's container draws its SVG into the plot, the tooltip layer over it.
    expect(plot.querySelector(':scope > svg')).not.toBe(null)
    expect(host.querySelector('[data-slot="chart-tooltip"]')!.parentElement).toBe(plot)
    const { config: unovis } = component.container().chart!
    expect(unovis.components!.map((mark) => mark instanceof GroupedBar)).toEqual([true])
    expect(unovis.margin).toEqual({ top: 8, right: 12, bottom: 24, left: 40 })
    expect(unovis.autoMargin).toBe(false)
    expect(unovis.xDomain).toEqual([-0.5, 3.5])
    expect(unovis.bleed).toEqual({ left: 0, right: 0 })
  })

  it('starts Unovis with the line of a line chart', async () => {
    const { component } = await renderChart(lineChart())
    const { config: unovis } = component.container().chart!
    expect(unovis.components!.map((mark) => mark instanceof Line)).toEqual([true])
  })

  it('follows new data: the x range, the table and one trigger per datum', async () => {
    const { component } = await renderChart(barChart())
    component.data.set(data.slice(0, 2))
    await flush()
    expect(component.container().chart!.config.xDomain).toEqual([-0.5, 1.5])
    expect(slot('chart-table')!.querySelectorAll('tbody tr').length).toBe(2)
    expect(triggers().length).toBe(2)
    expect(slot('chart-tooltip')!.style.gridTemplateColumns.replace('0px', '0')).toBe(
      'repeat(2, minmax(0, 1fr))',
    )
  })

  it('throws for a part outside a uiChartContainer', async () => {
    @Component({ imports, template: `<div uiChartTooltip [aria-label]="label"></div>` })
    class Outside {
      readonly label = 'Outside'
    }
    await expect(render(Outside)).rejects.toThrow(
      'Base UI: chart parts must be placed inside a uiChartContainer element.',
    )
  })

  it('renders a table view of every value, with the config labels as headers', async () => {
    await renderChart(barChart())
    const table = slot('chart-table')!
    expect(table.tagName).toBe('TABLE')
    expect(classes(table)).toEqual(classesOf(styles.chartTableClassName))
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
    await renderChart(barChart())
    const legend = slot('chart-legend-content')!
    expect(classes(legend)).toEqual(
      classesOf(cn(styles.chartLegendContentClassName, styles.chartLegendContentBottomClassName)),
    )
    expect([...legend.children].map((item) => item.textContent)).toEqual(['Desktop', 'Mobile'])
    const indicators = legend.querySelectorAll<HTMLElement>('[data-slot="chart-legend-indicator"]')
    expect([...indicators].map((indicator) => indicator.style.backgroundColor)).toEqual([
      'var(--color-desktop)',
      'var(--color-mobile)',
    ])
    // After the plot, in the chart, not inside the Unovis container.
    const chart = slot('chart')!
    const plot = chart.children[1]
    expect(legend.closest('[data-slot="chart"]')).toBe(chart)
    expect(plot.contains(legend)).toBe(false)
    expect(plot.compareDocumentPosition(legend) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('is not rendered for one series, even when the chart asks for one', async () => {
    await renderChart(lineChart('<div uiChartLegend><div uiChartLegendContent></div></div>'))
    expect(slot('chart')).not.toBe(null)
    expect(slot('chart-legend-content')).toBe(null)
  })

  it('takes the uiChartLegend child in place of the default, above the plot with verticalAlign="top"', async () => {
    await renderChart(
      barChart(
        `<div uiChartLegend verticalAlign="top"><div uiChartLegendContent class="mt-7"></div></div>`,
      ),
    )
    const legends = document.querySelectorAll('[data-slot="chart-legend-content"]')
    expect(legends.length).toBe(1)
    expect(classes(legends[0])).toEqual(
      classesOf(
        cn(styles.chartLegendContentClassName, styles.chartLegendContentTopClassName, 'mt-7'),
      ),
    )
  })
})

describe('ChartTooltip', () => {
  it('lays one trigger per datum over the plot area, a toolbar with one tab stop', async () => {
    await renderChart(barChart())
    const layer = slot('chart-tooltip')!
    expect(layer.getAttribute('role')).toBe('toolbar')
    expect(layer.getAttribute('aria-label')).toBe('Chart data')
    expect(classes(layer)).toEqual(classesOf(styles.chartTooltipClassName))
    expect(layer.style.gridTemplateColumns.replace('0px', '0')).toBe('repeat(4, minmax(0, 1fr))')
    expect([layer.style.top, layer.style.right, layer.style.bottom, layer.style.left]).toEqual([
      '8px',
      '12px',
      '24px',
      '40px',
    ])
    expect(triggers().map((trigger) => trigger.tagName)).toEqual(Array(4).fill('BUTTON'))
    expect(triggers().map((trigger) => trigger.getAttribute('aria-label'))).toEqual([
      'January, Desktop 186, Mobile 80',
      'February, Desktop 305, Mobile 200',
      'March, Desktop 237, Mobile 120',
      'April, Desktop 73, Mobile 190',
    ])
    expect(triggers().map((trigger) => trigger.tabIndex)).toEqual([0, -1, -1, -1])
    expect(classes(triggers()[0])).toEqual(
      classesOf(cn(styles.chartTooltipTriggerClassName, styles.chartTooltipCursorBandClassName)),
    )
  })

  it('insets the layer by the margin bound on the container', async () => {
    @Component({
      imports,
      template: `<div
        uiChartContainer
        [config]="config"
        [data]="data"
        index="month"
        [margin]="{ left: 60 }"
      >
        <div uiChartTooltip></div>
      </div>`,
    })
    class Inset {
      readonly config = config
      readonly data = data
    }
    await renderChart(Inset)
    const layer = slot('chart-tooltip')!
    expect([layer.style.top, layer.style.right, layer.style.bottom, layer.style.left]).toEqual([
      '8px',
      '12px',
      '24px',
      '60px',
    ])
  })

  it('opens on hover with the datum label and every series at that x', async () => {
    await renderChart(barChart())
    expect(slot('chart-tooltip-content')).toBe(null)
    await interact(() => hover(triggers()[1]))
    const content = slot('chart-tooltip-content')!
    expect(classes(content)).toEqual(classesOf(styles.chartTooltipContentClassName))
    expect(content.firstElementChild!.textContent).toBe('February')
    expect(tooltipRows()).toEqual(['Desktop305', 'Mobile200'])
    const indicators = content.querySelectorAll<HTMLElement>(
      '[data-slot="chart-tooltip-indicator"]',
    )
    expect(
      [...indicators].map((indicator) => indicator.style.getPropertyValue('--color-bg')),
    ).toEqual(['var(--color-desktop)', 'var(--color-mobile)'])
    expect(slot('chart-tooltip-popup')!.contains(content)).toBe(true)
    const rows = [...content.lastElementChild!.children]
    expect(rows.map((row) => classes(row))).toEqual(
      Array(2).fill(
        classesOf(cn(styles.chartTooltipItemClassName, styles.chartTooltipItemDotClassName)),
      ),
    )
    expect(triggers()[1].hasAttribute('data-popup-open')).toBe(true)
  })

  it('shows the content again after it closed, for the datum hovered next', async () => {
    await renderChart(barChart())
    await interact(() => hover(triggers()[0]))
    expect(slot('chart-tooltip-content')!.firstElementChild!.textContent).toBe('January')
    await interact(() => unhover(triggers()[0]))
    expect(slot('chart-tooltip-content')).toBe(null)
    await interact(() => hover(triggers()[2]))
    expect(slot('chart-tooltip-content')!.firstElementChild!.textContent).toBe('March')
  })

  it('opens on keyboard focus, and the arrow keys move it to the next datum', async () => {
    await renderChart(barChart())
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
    await renderChart(lineChart())
    await interact(() => hover(triggers()[2]))
    const content = slot('chart-tooltip-content')!
    // No label row of its own: the one row holds the label, the name and the value.
    expect(content.children.length).toBe(1)
    expect(tooltipRows()).toEqual(['MarchDesktop237'])
    expect(classes(content.querySelector('[data-slot="chart-tooltip-indicator"]')!)).toEqual(
      classesOf(
        cn(styles.chartTooltipIndicatorClassName, styles.chartTooltipIndicatorLineClassName),
      ),
    )
    expect(classes(triggers()[2])).toEqual(
      classesOf(cn(styles.chartTooltipTriggerClassName, styles.chartTooltipCursorLineClassName)),
    )
  })

  it('shows the config label of a label that is a config key', async () => {
    @Component({
      imports,
      template: `<div uiChartContainer [config]="config" [data]="data" index="month">
        <div uiChartTooltip><div uiChartTooltipContent [label]="'mobile'"></div></div>
      </div>`,
    })
    class KeyLabel {
      readonly config = config
      readonly data = data
    }
    await renderChart(KeyLabel)
    await interact(() => hover(triggers()[0]))
    expect(slot('chart-tooltip-content')!.firstElementChild!.textContent).toBe('Mobile')
  })

  it('renders a default content without a uiChartTooltipContent child', async () => {
    @Component({
      imports,
      template: `<div uiChartContainer [config]="config" [data]="data" index="month">
        <div uiChartTooltip></div>
      </div>`,
    })
    class Default {
      readonly config = config
      readonly data = data
    }
    await renderChart(Default)
    await interact(() => hover(triggers()[3]))
    expect(slot('chart-tooltip-content')!.firstElementChild!.textContent).toBe('April')
    expect(tooltipRows()).toEqual(['Desktop73', 'Mobile190'])
  })
})
