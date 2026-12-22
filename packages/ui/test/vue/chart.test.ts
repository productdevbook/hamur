import { GroupedBar, Line } from '@unovis/ts'
import { VisAxis, VisGroupedBar, VisLine } from '@unovis/vue'
import { h, nextTick } from 'vue'
import type { VNode } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as styles from '../../styles/chart.ts'
import { cn } from '../../styles/utils.ts'
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '../../vue/chart'
import { unmountAll } from './mount.ts'
import { render, slot } from './parts.ts'

// jsdom has no ResizeObserver, so Unovis falls back to @juggle/resize-observer, whose `disconnect`
// throws for the first container destroyed after a task has run (jsdom only: a browser has its
// own). An inert one is set before Unovis loads (`vi.hoisted` runs before the imports); jsdom lays
// nothing out to observe anyway.
vi.hoisted(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
})

// Runs in jsdom (`ui-vue`) and in Chromium (`ui-vue-chromium`, vitest.vue-chromium.config.mts);
// the tests that measure the plot need Chromium's layout. As test/react/chart.test.tsx.
const isJSDOM = /jsdom/.test(navigator.userAgent)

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

const x = (_: Datum, i: number) => i

function barChart(props: { config?: ChartConfig; children?: VNode[] } = {}) {
  return h(
    ChartContainer,
    {
      config: props.config ?? config,
      data,
      index: 'month',
      style: { width: '400px', height: '240px' },
    },
    () => [
      h(VisGroupedBar<Datum>, {
        x,
        y: [(d: Datum) => d.desktop, (d: Datum) => d.mobile],
        color: ['var(--color-desktop)', 'var(--color-mobile)'],
      }),
      isJSDOM
        ? null
        : h(VisAxis<Datum>, {
            type: 'x',
            tickValues: data.map((_, i) => i),
            tickFormat: (i: number | Date) => data[Number(i)].month,
          }),
      h(ChartTooltip, { content: h(ChartTooltipContent) }),
      ...(props.children ?? []),
    ],
  )
}

function lineChart(props: { children?: VNode[] } = {}) {
  return h(
    ChartContainer,
    {
      config: { desktop: config.desktop },
      data,
      index: 'month',
      style: { width: '400px', height: '240px' },
    },
    () => [
      h(VisLine<Datum>, { x, y: (d: Datum) => d.desktop, color: 'var(--color-desktop)' }),
      h(ChartTooltip, { cursor: 'line', content: h(ChartTooltipContent, { indicator: 'line' }) }),
      ...(props.children ?? []),
    ],
  )
}

/** Unovis loads after mount: waits until every chart on the page has it. */
async function renderChart(...args: Parameters<typeof render>) {
  const host = await render(...args)
  await vi.waitFor(() =>
    expect(document.querySelector('[data-slot="chart"]:not([data-state="ready"])')).toBeNull(),
  )
  await nextTick()
  return host
}

function triggers() {
  return [...document.querySelectorAll<HTMLElement>('[data-slot="chart-tooltip-trigger"]')]
}

async function interact(action: () => void) {
  action()
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 20))
  await nextTick()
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
    await renderChart(() =>
      barChart({
        config: {
          desktop: { label: 'Desktop', color: 'var(--chart-4)' },
          mobile: { label: 'Mobile', theme: { light: 'red', dark: 'blue' } },
          tablet: { label: 'Tablet' },
        },
      }),
    )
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
    await renderChart(() => barChart())
    const classes = slot('chart')!.getAttribute('class')!.split(' ')
    for (let i = 0; i < 5; i += 1) {
      expect(classes).toContain(`[--vis-color${i}:var(--chart-${i + 1})]`)
    }
    expect(classes).toContain('[--vis-axis-tick-label-color:var(--muted-foreground)]')
  })

  it('renders the plot in the Unovis XY container, with the bar and line marks inside it', async () => {
    await renderChart(() => [barChart(), lineChart()])
    const plots = [...document.querySelectorAll<HTMLElement>('[data-vis-xy-container]')]
    expect(plots.map((plot) => plot.parentElement?.getAttribute('data-slot'))).toEqual([
      'chart',
      'chart',
    ])
    expect(plots.map((plot) => plot.className)).toEqual([
      cn('unovis-xy-container', styles.chartPlotClassName),
      cn('unovis-xy-container', styles.chartPlotClassName),
    ])
    // The tooltip layer is the plot's child, over the SVG Unovis draws into the same element.
    expect(plots.map((plot) => plot.querySelector('[data-slot="chart-tooltip"]') !== null)).toEqual(
      [true, true],
    )
  })

  it('renders a table view of every value, with the config labels as headers', async () => {
    await renderChart(() => barChart())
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
    await renderChart(() => barChart())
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
  })

  it('is not rendered for one series, even when the chart asks for one', async () => {
    await renderChart(() =>
      lineChart({ children: [h(ChartLegend, { content: h(ChartLegendContent) })] }),
    )
    expect(slot('chart')).not.toBe(null)
    expect(slot('chart-legend-content')).toBe(null)
  })

  it('takes the ChartLegend child in place of the default, above the plot with verticalAlign="top"', async () => {
    await renderChart(() =>
      barChart({
        children: [
          h(ChartLegend, {
            verticalAlign: 'top',
            content: h(ChartLegendContent, { class: 'mt-7' }),
          }),
        ],
      }),
    )
    const legends = document.querySelectorAll('[data-slot="chart-legend-content"]')
    expect(legends.length).toBe(1)
    expect(legends[0].getAttribute('class')).toBe(
      cn(styles.chartLegendContentClassName, styles.chartLegendContentTopClassName, 'mt-7'),
    )
    expect(legends[0].parentElement).toBe(slot('chart'))
  })
})

describe('ChartTooltip', () => {
  it('lays one trigger per datum over the plot area, a toolbar with one tab stop', async () => {
    await renderChart(() => barChart())
    const layer = slot('chart-tooltip')!
    expect(layer.getAttribute('role')).toBe('toolbar')
    expect(layer.getAttribute('aria-label')).toBe('Chart data')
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
    await renderChart(() => barChart())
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
    await renderChart(() => barChart())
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
    await renderChart(() => lineChart())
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

/** Lets Unovis's ResizeObserver and animation frames render the chart. */
async function settle() {
  await new Promise((resolve) => setTimeout(resolve, 600))
  await nextTick()
}

function centre(box: DOMRect) {
  return box.left + box.width / 2
}

// Unovis lays the marks out from the plot's size; jsdom has none.
describe.skipIf(isJSDOM)('charts in the browser', () => {
  it('renders a bar chart in the series colours, each bar group centred on its trigger', async () => {
    await renderChart(() => barChart())
    await settle()
    const bars = [...document.querySelectorAll<SVGPathElement>(`.${GroupedBar.selectors.bar}`)]
    expect(bars.length).toBe(8)
    const fills = new Set(bars.map((bar) => getComputedStyle(bar).fill))
    const probe = document.createElement('div')
    slot('chart')!.append(probe)
    const colour = (value: string) => {
      probe.style.color = value
      return getComputedStyle(probe).color
    }
    expect(fills).toEqual(new Set([colour('var(--color-desktop)'), colour('var(--color-mobile)')]))
    const groups = [...document.querySelectorAll<SVGGElement>(`.${GroupedBar.selectors.barGroup}`)]
    expect(groups.length).toBe(4)
    groups.forEach((group, i) => {
      expect(
        Math.abs(
          centre(group.getBoundingClientRect()) - centre(triggers()[i].getBoundingClientRect()),
        ),
      ).toBeLessThan(1)
    })
    // The x axis is drawn below the plot, in the margin the tooltip layer leaves out.
    const layer = slot('chart-tooltip')!.getBoundingClientRect()
    // Ticks Unovis drew before the first measure still fade out, empty.
    const labels = [...document.querySelectorAll('[axis-type="x"] text')].filter(
      (label) => label.textContent,
    )
    expect(labels.map((label) => label.textContent)).toEqual(data.map((datum) => datum.month))
    expect(
      Math.min(...labels.map((label) => label.getBoundingClientRect().top)),
    ).toBeGreaterThanOrEqual(layer.bottom - 1)
  })

  it('renders a line chart whose points sit at the centres of the first and last triggers', async () => {
    await renderChart(() => lineChart())
    await settle()
    const line = document.querySelector<SVGPathElement>(`.${Line.selectors.linePath}`)!
    expect(line.getAttribute('d')).toMatch(/^M/)
    const box = line.getBoundingClientRect()
    const all = triggers()
    expect(Math.abs(box.left - centre(all[0].getBoundingClientRect()))).toBeLessThan(2)
    expect(Math.abs(box.right - centre(all[3].getBoundingClientRect()))).toBeLessThan(2)
  })

  it('shows the tooltip above the hovered column, for the datum under the pointer', async () => {
    // Room above the plot, so the tooltip need not flip below it.
    await renderChart(() => h('div', { style: { paddingTop: '160px' } }, [barChart()]))
    await settle()
    const target = triggers()[3]
    const box = target.getBoundingClientRect()
    // The trigger is what the pointer meets over the bar, not the SVG beneath it.
    expect(document.elementFromPoint(centre(box), box.bottom - 2)).toBe(target)
    await interact(() => hover(target))
    const content = slot('chart-tooltip-content')!
    expect(content.firstElementChild!.textContent).toBe('April')
    const popup = content.getBoundingClientRect()
    expect(popup.bottom).toBeLessThanOrEqual(box.top)
    expect(Math.abs(centre(popup) - centre(box))).toBeLessThan(1)
  })
})
