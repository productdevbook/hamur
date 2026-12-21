import { NgComponentOutlet } from '@angular/common'
import {
  Component,
  DestroyRef,
  afterNextRender,
  afterRenderEffect,
  computed,
  contentChild,
  inject,
  input,
  signal,
  viewChild,
  type ElementRef,
  type Type,
} from '@angular/core'
import { browserModule } from '@hamur/ui-core/browser-module'
import { ToolbarButton, ToolbarRoot } from '@hamur/ui-angular/toolbar'
import {
  TooltipPopup,
  TooltipPortal,
  TooltipPositioner,
  TooltipRoot,
  TooltipTrigger,
} from '@hamur/ui-angular/tooltip'
import { Ref } from '@hamur/ui-angular/unstable-ref'
import type { Axis, XYComponentCore, XYContainer } from '@unovis/ts'
import {
  chartContainerClassName,
  chartLegendContentBottomClassName,
  chartLegendContentClassName,
  chartLegendContentTopClassName,
  chartLegendIndicatorClassName,
  chartLegendItemClassName,
  chartPlotClassName,
  chartTableClassName,
  chartTooltipClassName,
  chartTooltipContentClassName,
  chartTooltipCursorBandClassName,
  chartTooltipCursorLineClassName,
  chartTooltipIndicatorClassName,
  chartTooltipIndicatorDashedClassName,
  chartTooltipIndicatorDotClassName,
  chartTooltipIndicatorLineClassName,
  chartTooltipIndicatorNestedDashedClassName,
  chartTooltipItemClassName,
  chartTooltipItemDotClassName,
  chartTooltipLabelClassName,
  chartTooltipListClassName,
  chartTooltipNameClassName,
  chartTooltipPopupClassName,
  chartTooltipPositionerClassName,
  chartTooltipTriggerClassName,
  chartTooltipValueClassName,
  chartTooltipValueRowClassName,
  chartTooltipValueRowFlatClassName,
  chartTooltipValueRowNestedClassName,
} from '../../styles/chart.ts'
import { cn } from '../../styles/utils.ts'

// The chart is Unovis's XY container (`@unovis/ts`) on the plot element, given the marks and axes as
// inputs, with React's fixed margin and x range. The tooltip is React's: Base UI Tooltip triggers in
// a Base UI Toolbar over the plot.

// Unovis touches the DOM as it is evaluated, so it loads when a chart renders in the browser.
const unovis = browserModule(() => import('./chart-unovis.client'))

type ClassValue = Parameters<typeof cn>[number]

// Format: { THEME_NAME: CSS_SELECTOR }
const THEMES = { light: '', dark: '.dark' } as const

// The plot area's inset. Unovis's auto margin is off, so the axes draw into this margin and the
// tooltip layer, positioned from the same numbers, covers exactly the plot.
const MARGIN = { top: 8, right: 12, bottom: 24, left: 40 }

type ChartConfig = Record<
  string,
  {
    label?: string
    /** A component drawn in place of the series' colour indicator. */
    icon?: Type<unknown>
  } & (
    | { color?: string; theme?: never }
    | { color?: never; theme: Record<keyof typeof THEMES, string> }
  )
>

type ChartDatum = Record<string, unknown>

type ChartMargin = { top?: number; right?: number; bottom?: number; left?: number }

/** The series of a chart: the keys of its config, in order. */
type ChartSeries = { dataKey: string; name: string; color: string }

type ChartTooltipItem = ChartSeries & { value: unknown; payload: ChartDatum }

type ChartLegendItem = ChartSeries & { value: string }

function seriesOf(config: ChartConfig): ChartSeries[] {
  return Object.keys(config).map((key) => ({
    dataKey: key,
    name: key,
    color: `var(--color-${key})`,
  }))
}

function formatValue(value: unknown) {
  return typeof value === 'number' ? value.toLocaleString() : String(value)
}

let nextChartId = 0

/**
 * `<div uiChartStyle [id] [config]>`: the config's colours as `--color-<key>` for the chart whose
 * `data-chart` is `id`, in a `<style>` for the light and the dark theme. Angular removes `<style>`
 * from templates, so the element is added by `[hamurRef]` and so only in the browser. Hidden.
 */
@Component({
  selector: '[uiChartStyle]',
  imports: [Ref],
  host: { hidden: '' },
  template: `<span [hamurRef]="styleRef()"></span>`,
})
class ChartStyle {
  readonly id = input.required<string>()
  readonly config = input.required<ChartConfig>()

  /** The CSS, or `null` when no series has a colour. */
  readonly css = computed(() => {
    const id = this.id()
    // A series without `color` or `theme` takes the next of the five chart tokens.
    const colorConfig = Object.entries(this.config()).map(([key, itemConfig], position) => [
      key,
      itemConfig.theme ??
        itemConfig.color ??
        (position < 5 ? `var(--chart-${position + 1})` : undefined),
    ]) as [string, string | Record<keyof typeof THEMES, string> | undefined][]
    if (!colorConfig.some(([, color]) => color)) {
      return null
    }
    return Object.entries(THEMES)
      .map(
        ([theme, prefix]) => `
${prefix} [data-chart=${id}] {
${colorConfig
  .map(([key, color]) => {
    const value = typeof color === 'object' ? color[theme as keyof typeof THEMES] : color
    return value ? `  --color-${key}: ${value};` : null
  })
  .filter(Boolean)
  .join('\n')}
}
`,
      )
      .join('\n')
  })

  protected readonly styleRef = computed(() => {
    const css = this.css()
    return (element: HTMLElement | null) => {
      if (!element || css === null) {
        return undefined
      }
      const style = element.ownerDocument.createElement('style')
      style.textContent = css
      element.append(style)
      return () => style.remove()
    }
  })
}

/**
 * `<div uiChartLegendContent>`: one item per series, its icon or a swatch in its colour and its
 * label. Inside a `uiChartLegend`, `payload` and `verticalAlign` come from the legend unless bound.
 */
@Component({
  selector: '[uiChartLegendContent]',
  imports: [NgComponentOutlet],
  host: { style: 'display: contents' },
  template: `@if (items()?.length) {
    <div data-slot="chart-legend-content" [class]="computedClass()">
      @for (item of items(); track item.dataKey) {
        <div [class]="itemClassName">
          @if (iconOf(item); as icon) {
            <ng-container *ngComponentOutlet="icon" />
          } @else {
            <div
              data-slot="chart-legend-indicator"
              [class]="indicatorClassName"
              [style.background-color]="item.color"
            ></div>
          }
          <ng-container>{{ labelOf(item) }}</ng-container>
        </div>
      }
    </div>
  }`,
})
class ChartLegendContent {
  readonly hideIcon = input(false)
  readonly nameKey = input<string>()
  readonly payload = input<ChartLegendItem[]>()
  readonly verticalAlign = input<'top' | 'bottom'>()
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly chart = useChart()
  protected readonly itemClassName = chartLegendItemClassName
  protected readonly indicatorClassName = chartLegendIndicatorClassName
  private readonly legend = inject(ChartLegend, { optional: true })

  protected readonly items = computed(() => this.payload() ?? this.legend?.payload())
  protected readonly computedClass = computed(() =>
    cn(
      chartLegendContentClassName,
      (this.verticalAlign() ?? this.legend?.verticalAlign() ?? 'bottom') === 'top'
        ? chartLegendContentTopClassName
        : chartLegendContentBottomClassName,
      this.userClass(),
    ),
  )

  protected iconOf(item: ChartLegendItem) {
    return this.hideIcon() ? undefined : this.configOf(item)?.icon
  }

  protected labelOf(item: ChartLegendItem) {
    return this.configOf(item)?.label
  }

  private configOf(item: ChartLegendItem) {
    return this.chart.config()[this.nameKey() ?? item.dataKey]
  }
}

/**
 * `<div uiChartLegend>`: the legend, below the plot (or above it, with `verticalAlign="top"`); for
 * one series there is none, the chart's title names it. Its content is a `uiChartLegendContent`
 * child, or a default one.
 */
@Component({
  selector: '[uiChartLegend]',
  imports: [ChartLegendContent],
  host: { style: 'display: contents' },
  template: `@if (payload()) {
    <ng-content><div uiChartLegendContent></div></ng-content>
  }`,
})
class ChartLegend {
  readonly verticalAlign = input<'top' | 'bottom'>('bottom')

  private readonly chart = useChart()

  /** One item per series, or nothing for fewer than two series. */
  readonly payload = computed<ChartLegendItem[] | undefined>(() => {
    const series = this.chart.series()
    return series.length < 2 ? undefined : series.map((item) => ({ ...item, value: item.dataKey }))
  })
}

/**
 * `<div uiChartContainer [config] [data] [components] index="month">`: the chart. The config's
 * colours as `--color-<key>`, a Unovis XY container for the marks and axes (`components`, `xAxis`,
 * `yAxis`), the tooltip (its child), then the legend and a table view of `data`. Each datum's x is
 * its position: give the Unovis components `x: (_, i) => i`. Unovis loads after the first render:
 * the root's `data-state` is `loading`, then `ready` or `failed`.
 */
@Component({
  selector: '[uiChartContainer]',
  imports: [ChartLegend, ChartStyle],
  host: {
    'data-slot': 'chart',
    '[attr.data-chart]': 'chartId()',
    '[attr.data-state]': 'loadState()',
    '[class]': 'computedClass()',
  },
  template: `<ng-container />
    <div uiChartStyle [id]="chartId()" [config]="config()"></div>
    <div #container [class]="plotClassName"><ng-content /></div>
    <ng-content select="[uiChartLegend]" />
    @if (!legend() && series().length > 1) {
      <div uiChartLegend></div>
    }
    <table data-slot="chart-table" [class]="tableClassName">
      <thead>
        <tr>
          <th scope="col">{{ labelOf(index()) }}</th>
          @for (item of series(); track item.dataKey) {
            <th scope="col">{{ labelOf(item.dataKey) }}</th>
          }
        </tr>
      </thead>
      <tbody>
        @for (datum of rows(); track $index) {
          <tr>
            <th scope="row">{{ format(datum[index()]) }}</th>
            @for (item of series(); track item.dataKey) {
              <td>{{ format(datum[item.dataKey]) }}</td>
            }
          </tr>
        }
      </tbody>
    </table>`,
})
class ChartContainer {
  readonly config = input.required<ChartConfig>()
  /** The key of each datum's label: the x axis category, the tooltip's title, the table's rows. */
  readonly index = input.required<string>()
  readonly id = input<string>()
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  /** The chart's data, one object per x position. */
  readonly data = input<ChartDatum[]>([])
  /** The Unovis XY components that draw the marks (`StackedBar`, `GroupedBar`, `Line`, `Area`). */
  readonly components = input<XYComponentCore<any>[]>([])
  /** Unovis's x axis (`new Axis({ type: 'x', … })`). */
  readonly xAxis = input<Axis<any>>()
  /** Unovis's y axis. */
  readonly yAxis = input<Axis<any>>()
  /** The plot area's inset in pixels, where the axes draw. */
  readonly margin = input<ChartMargin>({})
  /** Called when Unovis fails to load; without it the error goes to `reportError`. */
  readonly onLoadError = input<(error: unknown) => void>()

  /** The Unovis container, once Unovis is loaded. */
  chart: XYContainer<ChartDatum> | undefined

  readonly chartId = computed(() => `chart-${this.id() ?? this.uid}`)
  readonly series = computed(() => seriesOf(this.config()))
  readonly rows = computed<readonly ChartDatum[]>(() => this.data())
  /** The plot's inset: React's margin with `margin`'s sides over it. */
  readonly inset = computed<Required<ChartMargin>>(() => ({ ...MARGIN, ...this.margin() }))

  protected readonly loadState = signal<'loading' | 'ready' | 'failed' | undefined>(undefined)
  protected readonly legend = contentChild(ChartLegend)
  protected readonly plotClassName = chartPlotClassName
  protected readonly tableClassName = chartTableClassName
  protected readonly computedClass = computed(() => cn(chartContainerClassName, this.userClass()))
  protected readonly format = formatValue

  private readonly uid = `c${nextChartId++}`
  private readonly plot = viewChild.required<ElementRef<HTMLElement>>('container')
  private readonly library = signal<typeof import('./chart-unovis.client') | undefined>(undefined)

  constructor() {
    let destroyed = false
    inject(DestroyRef).onDestroy(() => {
      destroyed = true
      this.chart?.destroy()
    })
    afterNextRender(() => {
      this.loadState.set('loading')
      unovis.load().then(
        (library) => {
          if (destroyed) return
          this.library.set(library)
          this.loadState.set('ready')
        },
        (error: unknown) => {
          if (destroyed) return
          this.loadState.set('failed')
          ;(this.onLoadError() ?? reportError)(error)
        },
      )
    })
    afterRenderEffect(() => {
      const library = this.library()
      if (!library) return
      const data = this.data()
      const config = {
        components: this.components(),
        xAxis: this.xAxis(),
        yAxis: this.yAxis(),
        margin: this.inset(),
        autoMargin: false,
        // Datum i spans [i - 0.5, i + 0.5]: bars and points sit at the centre of equal columns.
        xDomain: [-0.5, data.length - 0.5] as [number, number],
        bleed: { left: 0, right: 0 },
      }
      if (this.chart) {
        this.chart.setData(data, true)
        this.chart.updateContainer(config)
      } else {
        this.chart = new library.XYContainer<ChartDatum>(this.plot().nativeElement, config, data)
      }
    })
  }

  protected labelOf(key: string) {
    return this.config()[key]?.label ?? key
  }
}

/**
 * The chart the part is in: its `config`, `rows` (its `data`), `index`, `series` and `inset()`. Call it in an
 * injection context below a `uiChartContainer` element.
 */
function useChart(): ChartContainer {
  const context = inject(ChartContainer, { optional: true })
  if (!context) {
    throw new Error(
      'Base UI: chart parts must be placed inside a uiChartContainer element. ' +
        'They read the config and data from it. ' +
        'Render uiChartTooltip, uiChartLegend and their contents as children of uiChartContainer.',
    )
  }
  return context
}

/**
 * `<div uiChartTooltipContent>`: the tooltip's label and one row per series. Inside a
 * `uiChartTooltip`, `active`, `payload` and `label` are the datum's unless bound. `formatter`
 * and `labelFormatter` return text.
 */
@Component({
  selector: '[uiChartTooltipContent]',
  imports: [NgComponentOutlet],
  host: { style: 'display: contents' },
  template: `@if (view(); as shown) {
    <div data-slot="chart-tooltip-content" [class]="computedClass()">
      @if (!shown.nest && shown.label !== null) {
        <div [class]="labelClass()">{{ shown.label }}</div>
      }
      <div [class]="listClassName">
        @for (item of shown.items; track item.dataKey; let position = $index) {
          <div [class]="itemClass()">
            @if (formatted(item, position) !== null) {
              <ng-container>{{ formatted(item, position) }}</ng-container>
            } @else {
              @if (iconOf(item); as icon) {
                <ng-container *ngComponentOutlet="icon" />
              } @else if (!hideIndicator()) {
                <div
                  data-slot="chart-tooltip-indicator"
                  [class]="indicatorClass(shown.nest)"
                  [style.--color-bg]="color() ?? item.color"
                  [style.--color-border]="color() ?? item.color"
                ></div>
              }
              <div [class]="valueRowClass(shown.nest)">
                <div [class]="listClassName">
                  @if (shown.nest && shown.label !== null) {
                    <div [class]="labelClass()">{{ shown.label }}</div>
                  }
                  <span [class]="nameClassName">{{ nameOf(item) }}</span>
                </div>
                @if (item.value != null) {
                  <span [class]="valueClassName">{{ format(item.value) }}</span>
                }
              </div>
            }
          </div>
        }
      </div>
    </div>
  }`,
})
class ChartTooltipContent {
  readonly active = input<boolean>()
  readonly payload = input<ChartTooltipItem[]>()
  readonly label = input<unknown>()
  readonly hideLabel = input(false)
  readonly hideIndicator = input(false)
  readonly indicator = input<'line' | 'dot' | 'dashed'>('dot')
  readonly labelFormatter = input<(label: string | null, payload: ChartTooltipItem[]) => string>()
  readonly labelClassName = input<ClassValue>('')
  readonly formatter =
    input<
      (
        value: unknown,
        name: string,
        item: ChartTooltipItem,
        index: number,
        payload: ChartDatum,
      ) => string
    >()
  readonly color = input<string>()
  readonly nameKey = input<string>()
  readonly labelKey = input<string>()
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly chart = useChart()
  protected readonly listClassName = chartTooltipListClassName
  protected readonly nameClassName = chartTooltipNameClassName
  protected readonly valueClassName = chartTooltipValueClassName
  protected readonly format = formatValue
  private readonly tooltip = inject(ChartTooltip, { optional: true })

  /** What the content shows, or `null` while it is not active or has no series. */
  protected view() {
    const fromTooltip = this.tooltip?.activeDatum()
    const active = this.active() ?? fromTooltip !== undefined
    const payload = this.payload() ?? (fromTooltip ? this.tooltip!.itemsOf(fromTooltip) : undefined)
    if (!active || !payload?.length) {
      return null
    }
    const label = this.label() ?? (fromTooltip ? fromTooltip[this.chart.index()] : undefined)
    const [first] = payload
    const labelKey = this.labelKey()
    const labelValue = labelKey ? first.payload[labelKey] : label
    const value =
      typeof labelValue === 'string'
        ? (this.chart.config()[labelValue]?.label ?? labelValue)
        : labelValue == null
          ? null
          : formatValue(labelValue)
    const labelFormatter = this.labelFormatter()
    const shown = this.hideLabel() || (!value && !labelFormatter)
    return {
      items: payload,
      label: shown ? null : labelFormatter ? labelFormatter(value, payload) : value,
      nest: payload.length === 1 && this.indicator() !== 'dot',
    }
  }

  protected readonly computedClass = computed(() =>
    cn(chartTooltipContentClassName, this.userClass()),
  )
  protected readonly labelClass = computed(() =>
    cn(chartTooltipLabelClassName, this.labelClassName()),
  )
  protected readonly itemClass = computed(() =>
    cn(chartTooltipItemClassName, this.indicator() === 'dot' && chartTooltipItemDotClassName),
  )

  protected indicatorClass(nest: boolean) {
    const indicator = this.indicator()
    return cn(
      chartTooltipIndicatorClassName,
      indicator === 'dot' && chartTooltipIndicatorDotClassName,
      indicator === 'line' && chartTooltipIndicatorLineClassName,
      indicator === 'dashed' && chartTooltipIndicatorDashedClassName,
      nest && indicator === 'dashed' && chartTooltipIndicatorNestedDashedClassName,
    )
  }

  protected valueRowClass(nest: boolean) {
    return cn(
      chartTooltipValueRowClassName,
      nest ? chartTooltipValueRowNestedClassName : chartTooltipValueRowFlatClassName,
    )
  }

  /** The `formatter`'s text for the row, or `null` for the default row. */
  protected formatted(item: ChartTooltipItem, position: number) {
    const formatter = this.formatter()
    return formatter && item.value !== undefined
      ? formatter(item.value, item.name, item, position, item.payload)
      : null
  }

  protected iconOf(item: ChartTooltipItem) {
    return this.configOf(item)?.icon
  }

  protected nameOf(item: ChartTooltipItem) {
    return this.configOf(item)?.label ?? item.name
  }

  private configOf(item: ChartTooltipItem) {
    const nameKey = this.nameKey()
    const key = nameKey ? String(item.payload[nameKey] ?? item.dataKey) : item.dataKey
    const config = this.chart.config()
    return config[key] ?? config[item.dataKey]
  }
}

/**
 * `<div uiChartTooltip>`: the tooltip, on Base UI's Tooltip. The host is a Base UI Toolbar over the
 * plot area (Tab reaches it, the arrow keys move between data) with one column per datum, each a
 * trigger that opens the tooltip on hover and on keyboard focus with every series at that x. Its
 * content is a `uiChartTooltipContent` child, or a default one; `cursor` marks the datum under the
 * pointer or focus with a shaded column (`band`), a hairline (`line`) or nothing (`false`).
 */
@Component({
  selector: '[uiChartTooltip]',
  imports: [
    ChartTooltipContent,
    ToolbarButton,
    TooltipPopup,
    TooltipPortal,
    TooltipPositioner,
    TooltipTrigger,
  ],
  hostDirectives: [
    TooltipRoot,
    { directive: ToolbarRoot, inputs: ['disabled', 'orientation', 'loopFocus'] },
  ],
  host: {
    'data-slot': 'chart-tooltip',
    '[attr.aria-label]': 'ariaLabel()',
    '[class]': 'computedClass()',
    '[style.top.px]': 'chart.inset().top',
    '[style.right.px]': 'chart.inset().right',
    '[style.bottom.px]': 'chart.inset().bottom',
    '[style.left.px]': 'chart.inset().left',
    '[style.grid-template-columns]': 'columns()',
  },
  template: `@for (datum of chart.rows(); track $index) {
      <button
        hamurToolbarButton
        hamurTooltipTrigger
        [payload]="$index"
        [delay]="0"
        [closeDelay]="0"
        data-slot="chart-tooltip-trigger"
        [attr.aria-label]="labelOf(datum)"
        [class]="triggerClass()"
      ></button>
    }
    <ng-template hamurTooltipPortal>
      <div hamurTooltipPositioner side="top" [sideOffset]="8" [class]="positionerClassName">
        <div hamurTooltipPopup data-slot="chart-tooltip-popup" [class]="popupClassName">
          @if (activeDatum()) {
            <ng-content><div uiChartTooltipContent></div></ng-content>
          }
        </div>
      </div>
    </ng-template>`,
})
class ChartTooltip {
  readonly cursor = input<'band' | 'line' | false>('band')
  readonly ariaLabel = input('Chart data', { alias: 'aria-label' })
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly chart = useChart()
  protected readonly positionerClassName = chartTooltipPositionerClassName
  protected readonly popupClassName = chartTooltipPopupClassName
  private readonly tooltip = inject(TooltipRoot)

  protected readonly computedClass = computed(() => cn(chartTooltipClassName, this.userClass()))
  protected readonly triggerClass = computed(() =>
    cn(
      chartTooltipTriggerClassName,
      this.cursor() === 'band' && chartTooltipCursorBandClassName,
      this.cursor() === 'line' && chartTooltipCursorLineClassName,
    ),
  )

  /** The datum of the trigger that opened the tooltip. */
  activeDatum(): ChartDatum | undefined {
    const position = this.tooltip.payload()
    return typeof position === 'number' ? this.chart.rows()[position] : undefined
  }

  /** Every series the datum has a value for. */
  itemsOf(datum: ChartDatum): ChartTooltipItem[] {
    return this.chart
      .series()
      .filter((item) => datum[item.dataKey] !== undefined)
      .map((item) => ({ ...item, value: datum[item.dataKey], payload: datum }))
  }

  protected columns() {
    return `repeat(${this.chart.rows().length}, minmax(0, 1fr))`
  }

  protected labelOf(datum: ChartDatum) {
    const config = this.chart.config()
    return [
      formatValue(datum[this.chart.index()]),
      ...this.itemsOf(datum).map(
        (item) => `${config[item.dataKey]?.label ?? item.dataKey} ${formatValue(item.value)}`,
      ),
    ].join(', ')
  }
}

export {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
  ChartStyle,
}
