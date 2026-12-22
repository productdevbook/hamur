import { GroupedBar, Line, XYContainer } from '@unovis/ts'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { registry } from '../../registry.ts'
import { buildRegistry, stripHeader } from '../../scripts/build-registry.ts'
import * as styles from '../../styles/chart.ts'
import { cn } from '../../styles/utils.ts'
import { flushSync, type Component } from 'svelte'
import ChartBarFixture, { data } from './fixtures/ChartBarFixture.svelte'
import ChartLineFixture from './fixtures/ChartLineFixture.svelte'
import ChartUpdateFixture from './fixtures/ChartUpdateFixture.svelte'
import ChartTopLegendFixture from './fixtures/ChartTopLegendFixture.svelte'
import { hover } from './hover.ts'
import { interact, mount, unmountAll } from './mount.ts'
import { slot } from './parts.ts'

// test/react/chart.test.tsx over the Svelte item, in jsdom: the layout tests (marks centred on
// their triggers) need a browser, which the ui-svelte project does not run.
afterEach(unmountAll)

/** Unovis loads after mount: waits until every chart on the page has it. */
async function mountChart<Props extends Record<string, any>>(
  component: Component<Props>,
  props?: Props,
) {
  const host = await mount(component, props)
  await vi.waitFor(() =>
    expect(document.querySelector('[data-slot="chart"]:not([data-state="ready"])')).toBeNull(),
  )
  flushSync()
  return host
}

function triggers() {
  return [...document.querySelectorAll<HTMLElement>('[data-slot="chart-tooltip-trigger"]')]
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
  return [...content.lastElementChild!.children].map((row) => row.textContent?.replace(/\s+/g, ''))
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
    await mountChart(ChartBarFixture, {
      config: {
        desktop: { label: 'Desktop', color: 'var(--chart-4)' },
        mobile: { label: 'Mobile', theme: { light: 'red', dark: 'blue' } },
        tablet: { label: 'Tablet' },
      },
    })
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
    await mountChart(ChartBarFixture)
    const classes = slot('chart')!.getAttribute('class')!.split(' ')
    for (let i = 0; i < 5; i += 1) {
      expect(classes).toContain(`[--vis-color${i}:var(--chart-${i + 1})]`)
    }
    expect(classes).toContain('[--vis-axis-tick-label-color:var(--muted-foreground)]')
  })

  it('renders a table view of every value, with the config labels as headers', async () => {
    await mountChart(ChartBarFixture)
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

/** Lets Unovis's animation frames draw the marks (jsdom has no size, so they are 0 wide). */
async function settle() {
  await new Promise((resolve) => setTimeout(resolve, 300))
}

/** Whether `element` is the Unovis XY container's element. */
const isPlot = (element: HTMLElement) => element.className === styles.chartPlotClassName

describe('Unovis marks', () => {
  it('draws a bar chart into the plot, a group per datum, a bar per series in its colour', async () => {
    await mountChart(ChartBarFixture)
    await settle()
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
    await mountChart(ChartLineFixture)
    await settle()
    const svg = slot('chart-tooltip')!.parentElement!.querySelector(':scope > svg')!
    const paths = svg.querySelectorAll(`.${Line.selectors.linePath}`)
    expect(paths.length).toBe(1)
    expect(paths[0].getAttribute('stroke')).toBe('var(--color-desktop)')
    expect(paths[0].getAttribute('d')).toMatch(/^M/)
    expect(svg.querySelector(`.${GroupedBar.selectors.bar}`)).toBe(null)
  })

  it('destroys the Unovis container with the chart', async () => {
    const destroy = vi.spyOn(XYContainer.prototype, 'destroy')
    await mountChart(ChartBarFixture)
    expect(document.querySelectorAll('[data-slot="chart"] svg').length).toBeGreaterThan(0)
    expect(destroy).not.toHaveBeenCalled()
    unmountAll()
    expect(destroy).toHaveBeenCalledTimes(1)
    destroy.mockRestore()
  })

  it('gives the container the new data when the data changes', async () => {
    await mountChart(ChartUpdateFixture)
    await settle()
    const svg = slot('chart')!.querySelector('svg')!
    const firstBar = () => svg.querySelector(`.${GroupedBar.selectors.bar}`)!.getAttribute('d')
    const before = firstBar()
    // The same length and x range: only the data differs.
    await interact(() => document.querySelector<HTMLElement>('[data-testid="reverse"]')!.click())
    await settle()
    expect(slot('chart')!.querySelector('svg')).toBe(svg)
    expect(firstBar()).not.toBe(before)
  })

  it('gives the same container the new x range when the data changes', async () => {
    const create = vi.spyOn(XYContainer.prototype, 'updateContainer')
    await mountChart(ChartUpdateFixture)
    await settle()
    const svg = slot('chart')!.querySelector('svg')!
    expect(svg.querySelectorAll(`.${GroupedBar.selectors.barGroup}`).length).toBe(4)
    const calls = create.mock.calls.length
    await interact(() => document.querySelector<HTMLElement>('[data-testid="cut"]')!.click())
    await settle()
    expect(slot('chart')!.querySelector('svg')).toBe(svg)
    expect(svg.querySelectorAll(`.${GroupedBar.selectors.barGroup}`).length).toBe(2)
    expect(create.mock.calls.at(-1)![0].xDomain).toEqual([-0.5, 1.5])
    expect(create.mock.calls.length).toBeGreaterThan(calls)
    create.mockRestore()
  })

  describe('with the plot 400px wide', () => {
    // jsdom measures nothing; Unovis reads the plot element's width and height.
    const width = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth')!
    const height = Object.getOwnPropertyDescriptor(Element.prototype, 'clientHeight')!
    beforeEach(() => {
      Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
        configurable: true,
        get(this: HTMLElement) {
          return isPlot(this) ? 400 : 0
        },
      })
      Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
        configurable: true,
        get(this: HTMLElement) {
          return isPlot(this) ? 240 : 0
        },
      })
    })
    afterEach(() => {
      delete (HTMLElement.prototype as { clientWidth?: number }).clientWidth
      delete (HTMLElement.prototype as { clientHeight?: number }).clientHeight
      expect(Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth')).toEqual(width)
      expect(Object.getOwnPropertyDescriptor(Element.prototype, 'clientHeight')).toEqual(height)
    })

    it('centres each bar group on its column, with no bleed', async () => {
      await mountChart(ChartBarFixture)
      await settle()
      const groups = [...document.querySelectorAll(`.${GroupedBar.selectors.barGroup}`)]
      // 348px of plot (400 less the 12px and 40px margins) in 4 columns of 87px.
      expect(groups.map((group) => group.getAttribute('transform'))).toEqual([
        'translate(43.5,0)',
        'translate(130.5,0)',
        'translate(217.5,0)',
        'translate(304.5,0)',
      ])
    })

    it('puts the line points at the centres of the first and last columns', async () => {
      await mountChart(ChartLineFixture)
      await settle()
      // 348px of plot (400 less the 12px and 40px margins) in 4 columns of 87px: the first point
      // at 43.5px, the last at 304.5px.
      const d = document.querySelector(`.${Line.selectors.linePath}`)!.getAttribute('d')!
      const xs = [...d.matchAll(/[MC]?(-?[\d.]+),(-?[\d.]+)/g)].map((match) => Number(match[1]))
      expect(xs[0]).toBeCloseTo(43.5)
      expect(xs.at(-1)).toBeCloseTo(304.5)
    })
  })
})

describe('ChartLegend', () => {
  it('is added below the plot for two series, one item per series in the series colour', async () => {
    await mountChart(ChartBarFixture)
    const legend = slot('chart-legend-content')!
    expect(legend.getAttribute('class')).toBe(
      cn(styles.chartLegendContentClassName, styles.chartLegendContentBottomClassName),
    )
    expect([...legend.children].map((item) => item.textContent?.trim())).toEqual([
      'Desktop',
      'Mobile',
    ])
    const indicators = legend.querySelectorAll<HTMLElement>('[data-slot="chart-legend-indicator"]')
    expect([...indicators].map((indicator) => indicator.style.backgroundColor)).toEqual([
      'var(--color-desktop)',
      'var(--color-mobile)',
    ])
    // A sibling of the plot, after it, not inside the Unovis container.
    expect(legend.parentElement).toBe(slot('chart'))
  })

  it('is not rendered for one series, even when the chart asks for one', async () => {
    await mountChart(ChartLineFixture, { withLegend: true })
    expect(slot('chart')).not.toBe(null)
    expect(slot('chart-legend-content')).toBe(null)
  })

  it('takes the legend snippet in place of the default, above the plot with verticalAlign="top"', async () => {
    await mountChart(ChartTopLegendFixture)
    const legends = document.querySelectorAll('[data-slot="chart-legend-content"]')
    expect(legends.length).toBe(1)
    expect(legends[0].getAttribute('class')).toBe(
      cn(styles.chartLegendContentClassName, styles.chartLegendContentTopClassName, 'mt-7'),
    )
  })
})

describe('ChartTooltip', () => {
  it('lays one trigger per datum over the plot area, a toolbar with one tab stop', async () => {
    await mountChart(ChartBarFixture)
    const layer = slot('chart-tooltip')!
    expect(layer.getAttribute('role')).toBe('toolbar')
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
    await mountChart(ChartBarFixture)
    expect(slot('chart-tooltip-content')).toBe(null)
    await interact(() => hover(triggers()[1]))
    const content = slot('chart-tooltip-content')!
    expect(content.getAttribute('class')).toBe(styles.chartTooltipContentClassName)
    expect(content.firstElementChild!.textContent?.trim()).toBe('February')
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
    await mountChart(ChartBarFixture)
    expect(slot('chart-tooltip-content')).toBe(null)
    await focusByKeyboard(triggers()[0])
    expect(slot('chart-tooltip-content')!.firstElementChild!.textContent?.trim()).toBe('January')
    expect(tooltipRows()).toEqual(['Desktop186', 'Mobile80'])
    await interact(() => {
      triggers()[0].dispatchEvent(
        new KeyboardEvent('keydown', { bubbles: true, key: 'ArrowRight' }),
      )
    })
    expect(document.activeElement).toBe(triggers()[1])
    expect(slot('chart-tooltip-content')!.firstElementChild!.textContent?.trim()).toBe('February')
  })

  it('nests the label beside the value for one series with indicator="line"', async () => {
    await mountChart(ChartLineFixture)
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

describe('the emitted Svelte chart item', () => {
  const item = buildRegistry({ entries: registry }).items.svelte!.chart
  const file = (name: string) =>
    stripHeader(item.files!.find((entry) => entry.target === `@ui/chart/${name}`)!.content)

  it('pins Unovis and depends on no other item', () => {
    expect(item.dependencies).toEqual(['@hamur/ui-core', '@hamur/ui-svelte', '@unovis/ts@1.7.1'])
    expect(item.registryDependencies?.map((url) => url.split('/').pop())).toEqual(['utils.json'])
  })

  it('imports Unovis, the Base UI parts and the class strings from the app', () => {
    expect(file('chart-container.svelte')).toContain("from '@unovis/ts'")
    const tooltip = file('chart-tooltip.svelte')
    expect(tooltip).toContain("from '@hamur/ui-svelte/tooltip'")
    expect(tooltip).not.toContain('../../styles/')
    expect(file('index.ts')).toContain('chartTooltipClassName')
  })
})
