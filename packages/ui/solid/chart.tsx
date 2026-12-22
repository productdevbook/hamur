import {
  For,
  Show,
  children,
  createContext,
  createSignal,
  createUniqueId,
  omit,
  onCleanup,
  useContext,
  type Component,
} from 'solid-js'
import { dynamic, type ComponentProps, type JSX } from '@solidjs/web'
import { browserModule } from '@hamur/ui-core/browser-module'
import { Toolbar as ToolbarPrimitive } from '@hamur/ui-solid/toolbar'
import type { ToolbarRootProps } from '@hamur/ui-solid/toolbar'
import { Tooltip as TooltipPrimitive } from '@hamur/ui-solid/tooltip'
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
} from '../styles/chart.ts'
import { cn } from '../styles/utils.ts'

// Unovis touches the DOM as it is evaluated, so it loads when a chart mounts.
const unovis = browserModule(() => import('./chart-unovis.client'))

type LoadState = 'loading' | 'ready' | 'failed'

// Format: { THEME_NAME: CSS_SELECTOR }
const THEMES = { light: '', dark: '.dark' } as const

// The plot area's inset. Unovis's auto margin is off, so the axes draw into this margin and the
// tooltip layer, positioned from the same numbers, covers exactly the plot.
const MARGIN = { top: 8, right: 12, bottom: 24, left: 40 }

export type ChartConfig = Record<
  string,
  {
    label?: JSX.Element
    icon?: Component
  } & (
    | { color?: string; theme?: never }
    | { color?: never; theme: Record<keyof typeof THEMES, string> }
  )
>

type ChartDatum = Record<string, unknown>

type ChartMargin = { top?: number; right?: number; bottom?: number; left?: number }

type ChartContextProps = {
  config: ChartConfig
  data: readonly ChartDatum[]
  index: string
  margin: Required<ChartMargin>
}

const ChartContext = createContext<ChartContextProps | null>(null)

function useChart() {
  const context = useContext(ChartContext)

  if (!context) {
    throw new Error(
      'Base UI: chart parts must be placed inside a <ChartContainer />. ' +
        'They read the config and data from it. ' +
        'Render ChartTooltip, ChartLegend and their contents as children of ChartContainer.',
    )
  }

  return context
}

/** The series of a chart: the keys of its config, in order. */
type ChartSeries = { dataKey: string; name: string; color: string }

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

function textOf(node: JSX.Element, fallback: string) {
  return typeof node === 'string' || typeof node === 'number' ? String(node) : fallback
}

type ChartContainerProps<Datum extends ChartDatum> = Omit<ComponentProps<'div'>, 'children'> & {
  config: ChartConfig
  /** The chart's data, one object per x position. */
  data: readonly Datum[]
  /** The key of each datum's label: the x axis category, the tooltip's title, the table's rows. */
  index: string
  /** The plot area's inset in pixels, where the axes draw. */
  margin?: ChartMargin
  /** The Unovis XY components that draw the marks (`StackedBar`, `GroupedBar`, `Line`, `Area`). */
  components?: XYComponentCore<Datum>[]
  /** Unovis's x axis (`new Axis({ type: 'x', … })`). */
  xAxis?: Axis<Datum>
  /** Unovis's y axis. */
  yAxis?: Axis<Datum>
  /** `ChartTooltip` and `ChartLegend`. */
  children?: JSX.Element
  /** Called when Unovis fails to load; without it the error goes to `reportError`. */
  onLoadError?: (error: unknown) => void
}

/**
 * The chart: the config's colours as `--color-<key>`, a Unovis XY container for the marks and
 * axes (`components`, `xAxis`, `yAxis`), the tooltip and legend (its children) and a table view of
 * `data`. Each datum's x is its position: give the Unovis components `x: (_, i) => i`. Unovis
 * loads after mount: the root's `data-state` is `loading`, then `ready` or `failed`.
 */
function ChartContainer<Datum extends ChartDatum>(props: ChartContainerProps<Datum>) {
  const rest = omit(
    props,
    'id',
    'class',
    'children',
    'config',
    'data',
    'index',
    'margin',
    'components',
    'xAxis',
    'yAxis',
    'onLoadError',
  )
  // Written from the plot's `ref`, which runs while the chart renders.
  const [loadState, setLoadState] = createSignal<LoadState | undefined>(undefined, {
    ownedWrite: true,
  })
  const uniqueId = createUniqueId()
  const chartId = () => `chart-${props.id ?? uniqueId.replace(/:/g, '')}`
  const context: ChartContextProps = {
    get config() {
      return props.config
    },
    get data() {
      return props.data
    },
    get index() {
      return props.index
    },
    get margin() {
      return { ...MARGIN, ...props.margin }
    },
  }

  return (
    <ChartContext value={context}>
      <div
        data-slot="chart"
        data-chart={chartId()}
        data-state={loadState()}
        class={cn(chartContainerClassName, props.class)}
        {...rest}
      >
        <ChartStyle id={chartId()} config={props.config} />
        <ChartPlot
          data={props.data}
          margin={context.margin}
          components={props.components}
          xAxis={props.xAxis}
          yAxis={props.yAxis}
          onState={setLoadState}
          onLoadError={props.onLoadError}
        >
          {props.children}
        </ChartPlot>
        <table data-slot="chart-table" class={chartTableClassName}>
          <thead>
            <tr>
              <th scope="col">{props.config[props.index]?.label ?? props.index}</th>
              <For each={seriesOf(props.config)}>
                {(item) => <th scope="col">{props.config[item.dataKey]?.label ?? item.dataKey}</th>}
              </For>
            </tr>
          </thead>
          <tbody>
            <For each={props.data}>
              {(datum) => (
                <tr>
                  <th scope="row">{formatValue(datum[props.index])}</th>
                  <For each={seriesOf(props.config)}>
                    {(item) => <td>{formatValue(datum[item.dataKey])}</td>}
                  </For>
                </tr>
              )}
            </For>
          </tbody>
        </table>
      </div>
    </ChartContext>
  )
}

/** `ChartLegendContent`'s element, the one child of the chart that sits beside the plot. */
function isLegend(node: unknown) {
  return node instanceof HTMLElement && node.dataset.slot === 'chart-legend-content'
}

/**
 * Unovis's XY container, started on the plot element by its ref, with the tooltip layer in it; the
 * legend (a sibling of the plot) follows it, the default one when the children have none. Unovis
 * reads `data`, `components` and the axes when it has loaded.
 */
function ChartPlot<Datum extends ChartDatum>(props: {
  data: readonly Datum[]
  margin: Required<ChartMargin>
  components?: XYComponentCore<Datum>[]
  xAxis?: Axis<Datum>
  yAxis?: Axis<Datum>
  children?: JSX.Element
  onState: (state: LoadState) => void
  onLoadError?: (error: unknown) => void
}) {
  // The children are made here, inside the chart's context, and a legend among them is moved out
  // of the plot.
  const resolved = children(() => props.children)
  const legends = () => resolved.toArray().filter(isLegend)
  const marks = () => resolved.toArray().filter((node) => !isLegend(node))
  let container: XYContainer<Datum> | undefined
  let disposed = false
  onCleanup(() => {
    disposed = true
    container?.destroy()
  })

  return (
    <>
      <div
        ref={(element) => {
          props.onState('loading')
          unovis.load().then(
            (library) => {
              if (disposed) return
              container = new library.XYContainer<Datum>(
                element,
                {
                  components: props.components ?? [],
                  xAxis: props.xAxis,
                  yAxis: props.yAxis,
                  margin: props.margin,
                  autoMargin: false,
                  // Datum i spans [i - 0.5, i + 0.5]: bars and points sit at the centre of equal columns.
                  xDomain: [-0.5, props.data.length - 0.5],
                  bleed: { left: 0, right: 0 },
                },
                props.data as Datum[],
              )
              props.onState('ready')
            },
            (error: unknown) => {
              if (disposed) return
              props.onState('failed')
              ;(props.onLoadError ?? reportError)(error)
            },
          )
        }}
        class={chartPlotClassName}
      >
        {marks()}
      </div>
      {/* `ChartLegend` renders nothing for one series. */}
      <Show when={legends().length > 0} fallback={<ChartLegend />}>
        {legends()}
      </Show>
    </>
  )
}

function ChartStyle(props: { id: string; config: ChartConfig }) {
  // A series without `color` or `theme` takes the next of the five chart tokens.
  const colorConfig = () =>
    Object.entries(props.config).map(([key, itemConfig], position) => [
      key,
      itemConfig.theme ??
        itemConfig.color ??
        (position < 5 ? `var(--chart-${position + 1})` : undefined),
    ]) as [string, string | Record<keyof typeof THEMES, string> | undefined][]

  return (
    <Show when={colorConfig().some(([, color]) => color)}>
      <style
        innerHTML={Object.entries(THEMES)
          .map(
            ([theme, prefix]) => `
${prefix} [data-chart=${props.id}] {
${colorConfig()
  .map(([key, color]) => {
    const value = typeof color === 'object' ? color[theme as keyof typeof THEMES] : color
    return value ? `  --color-${key}: ${value};` : null
  })
  .filter(Boolean)
  .join('\n')}
}
`,
          )
          .join('\n')}
      />
    </Show>
  )
}

type ChartTooltipItem = ChartSeries & { value: unknown; payload: ChartDatum }

/**
 * The tooltip, on Base UI's Tooltip: one column per datum over the plot area, a toolbar of
 * buttons (Tab reaches it, the arrow keys move between data), each a trigger that opens the
 * tooltip on hover and on keyboard focus with every series at that x.
 */
function ChartTooltip(
  props: Omit<ToolbarRootProps, 'style'> & {
    /** The tooltip's content, given `active`, `payload` and `label` for the datum. */
    content?: Component<ChartTooltipContentProps>
    /** What marks the datum under the pointer or focus: a shaded column, a hairline, or nothing. */
    cursor?: 'band' | 'line' | false
    style?: JSX.CSSProperties
  },
) {
  const chart = useChart()
  const rest = omit(props, 'content', 'cursor', 'class', 'style', 'aria-label')
  const Content = dynamic(() => props.content ?? ChartTooltipContent)
  const cursor = () => props.cursor ?? 'band'
  const itemsOf = (datum: ChartDatum): ChartTooltipItem[] =>
    seriesOf(chart.config)
      .filter((item) => datum[item.dataKey] !== undefined)
      .map((item) => ({
        ...item,
        value: datum[item.dataKey],
        payload: datum,
      }))

  return (
    <TooltipPrimitive.Root>
      {(tooltip) => (
        <>
          <ToolbarPrimitive.Root
            data-slot="chart-tooltip"
            aria-label={props['aria-label'] ?? 'Chart data'}
            class={cn(chartTooltipClassName, props.class)}
            style={{
              top: `${chart.margin.top}px`,
              right: `${chart.margin.right}px`,
              bottom: `${chart.margin.bottom}px`,
              left: `${chart.margin.left}px`,
              'grid-template-columns': `repeat(${chart.data.length}, minmax(0, 1fr))`,
              ...props.style,
            }}
            {...rest}
          >
            <For each={chart.data}>
              {(datum, column) => (
                <TooltipPrimitive.Trigger
                  payload={column()}
                  delay={0}
                  closeDelay={0}
                  render={(triggerProps) => <ToolbarPrimitive.Button {...triggerProps} />}
                  data-slot="chart-tooltip-trigger"
                  aria-label={[
                    formatValue(datum[chart.index]),
                    ...itemsOf(datum).map(
                      (item) =>
                        `${textOf(chart.config[item.dataKey]?.label, item.dataKey)} ${formatValue(item.value)}`,
                    ),
                  ].join(', ')}
                  class={cn(
                    chartTooltipTriggerClassName,
                    cursor() === 'band' && chartTooltipCursorBandClassName,
                    cursor() === 'line' && chartTooltipCursorLineClassName,
                  )}
                />
              )}
            </For>
          </ToolbarPrimitive.Root>
          <TooltipPrimitive.Portal>
            <TooltipPrimitive.Positioner
              side="top"
              sideOffset={8}
              class={chartTooltipPositionerClassName}
            >
              <TooltipPrimitive.Popup
                data-slot="chart-tooltip-popup"
                class={chartTooltipPopupClassName}
              >
                {/* The column of the trigger that opened the tooltip. */}
                <Show when={tooltip.payload !== undefined && chart.data[tooltip.payload as number]}>
                  {(datum) => (
                    <Content active payload={itemsOf(datum())} label={datum()[chart.index]} />
                  )}
                </Show>
              </TooltipPrimitive.Popup>
            </TooltipPrimitive.Positioner>
          </TooltipPrimitive.Portal>
        </>
      )}
    </TooltipPrimitive.Root>
  )
}

type ChartTooltipContentProps = ComponentProps<'div'> & {
  active?: boolean
  payload?: ChartTooltipItem[]
  label?: unknown
  hideLabel?: boolean
  hideIndicator?: boolean
  indicator?: 'line' | 'dot' | 'dashed'
  labelFormatter?: (label: JSX.Element, payload: ChartTooltipItem[]) => JSX.Element
  labelClassName?: string
  formatter?: (
    value: unknown,
    name: string,
    item: ChartTooltipItem,
    index: number,
    payload: ChartDatum,
  ) => JSX.Element
  color?: string
  nameKey?: string
  labelKey?: string
}

function ChartTooltipContent(props: ChartTooltipContentProps) {
  const chart = useChart()
  const rest = omit(
    props,
    'active',
    'payload',
    'class',
    'indicator',
    'hideLabel',
    'hideIndicator',
    'label',
    'labelFormatter',
    'labelClassName',
    'formatter',
    'color',
    'nameKey',
    'labelKey',
  )
  const indicator = () => props.indicator ?? 'dot'
  const payload = () => props.payload ?? []
  const value = () => {
    const labelValue = props.labelKey ? payload()[0]?.payload[props.labelKey] : props.label
    return typeof labelValue === 'string'
      ? (chart.config[labelValue]?.label ?? labelValue)
      : labelValue == null
        ? null
        : formatValue(labelValue)
  }
  const tooltipLabel = () =>
    props.hideLabel || (!value() && !props.labelFormatter) ? null : (
      <div class={cn(chartTooltipLabelClassName, props.labelClassName)}>
        {props.labelFormatter ? props.labelFormatter(value(), payload()) : value()}
      </div>
    )
  const nestLabel = () => payload().length === 1 && indicator() !== 'dot'

  return (
    <Show when={props.active && payload().length > 0}>
      <div
        data-slot="chart-tooltip-content"
        class={cn(chartTooltipContentClassName, props.class)}
        {...rest}
      >
        {!nestLabel() ? tooltipLabel() : null}
        <div class={chartTooltipListClassName}>
          <For each={payload()}>
            {(item, position) => {
              const key = () =>
                props.nameKey ? String(item.payload[props.nameKey] ?? item.dataKey) : item.dataKey
              const itemConfig = () => chart.config[key()] ?? chart.config[item.dataKey]
              const indicatorColor = () => props.color ?? item.color
              const Icon = dynamic(() => itemConfig()?.icon)

              return (
                <div
                  class={cn(
                    chartTooltipItemClassName,
                    indicator() === 'dot' && chartTooltipItemDotClassName,
                  )}
                >
                  <Show
                    when={!(props.formatter && item.value !== undefined)}
                    fallback={props.formatter?.(
                      item.value,
                      item.name,
                      item,
                      position(),
                      item.payload,
                    )}
                  >
                    <Show when={!itemConfig()?.icon} fallback={<Icon />}>
                      <Show when={!props.hideIndicator}>
                        <div
                          data-slot="chart-tooltip-indicator"
                          class={cn(
                            chartTooltipIndicatorClassName,
                            indicator() === 'dot' && chartTooltipIndicatorDotClassName,
                            indicator() === 'line' && chartTooltipIndicatorLineClassName,
                            indicator() === 'dashed' && chartTooltipIndicatorDashedClassName,
                            nestLabel() &&
                              indicator() === 'dashed' &&
                              chartTooltipIndicatorNestedDashedClassName,
                          )}
                          style={{
                            '--color-bg': indicatorColor(),
                            '--color-border': indicatorColor(),
                          }}
                        />
                      </Show>
                    </Show>
                    <div
                      class={cn(
                        chartTooltipValueRowClassName,
                        nestLabel()
                          ? chartTooltipValueRowNestedClassName
                          : chartTooltipValueRowFlatClassName,
                      )}
                    >
                      <div class={chartTooltipListClassName}>
                        {nestLabel() ? tooltipLabel() : null}
                        <span class={chartTooltipNameClassName}>
                          {itemConfig()?.label ?? item.name}
                        </span>
                      </div>
                      <Show when={item.value != null}>
                        <span class={chartTooltipValueClassName}>{formatValue(item.value)}</span>
                      </Show>
                    </div>
                  </Show>
                </div>
              )
            }}
          </For>
        </div>
      </div>
    </Show>
  )
}

type ChartLegendItem = ChartSeries & { value: string }

/**
 * The legend, below the plot (or above it, with `verticalAlign="top"`); for one series there is
 * none, the chart's title names it.
 */
function ChartLegend(props: {
  /** The legend's content, given `payload` (one item per series) and `verticalAlign`. */
  content?: Component<ChartLegendContentProps>
  verticalAlign?: 'top' | 'bottom'
}) {
  const chart = useChart()
  const Content = dynamic(() => props.content ?? ChartLegendContent)
  const series = () => seriesOf(chart.config)

  return (
    <Show when={series().length >= 2}>
      <Content
        payload={series().map((item) => ({ ...item, value: item.dataKey }))}
        verticalAlign={props.verticalAlign ?? 'bottom'}
      />
    </Show>
  )
}

type ChartLegendContentProps = ComponentProps<'div'> & {
  hideIcon?: boolean
  nameKey?: string
  payload?: ChartLegendItem[]
  verticalAlign?: 'top' | 'bottom'
}

function ChartLegendContent(props: ChartLegendContentProps) {
  const chart = useChart()
  const rest = omit(props, 'class', 'hideIcon', 'payload', 'verticalAlign', 'nameKey')

  return (
    <Show when={props.payload?.length}>
      <div
        data-slot="chart-legend-content"
        class={cn(
          chartLegendContentClassName,
          (props.verticalAlign ?? 'bottom') === 'top'
            ? chartLegendContentTopClassName
            : chartLegendContentBottomClassName,
          props.class,
        )}
        {...rest}
      >
        <For each={props.payload}>
          {(item) => {
            const itemConfig = () => chart.config[props.nameKey ?? item.dataKey]
            const Icon = dynamic(() => itemConfig()?.icon)

            return (
              <div class={chartLegendItemClassName}>
                <Show
                  when={itemConfig()?.icon && !props.hideIcon}
                  fallback={
                    <div
                      data-slot="chart-legend-indicator"
                      class={chartLegendIndicatorClassName}
                      style={{ 'background-color': item.color }}
                    />
                  }
                >
                  <Icon />
                </Show>
                {itemConfig()?.label}
              </div>
            )
          }}
        </For>
      </div>
    </Show>
  )
}

export {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
  ChartStyle,
}
