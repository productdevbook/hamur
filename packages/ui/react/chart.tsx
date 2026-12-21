'use client'

import * as React from 'react'
import { browserModule } from '@hamur/ui-core/browser-module'
import { Toolbar as ToolbarPrimitive } from '@hamur/ui-react/toolbar'
import { Tooltip as TooltipPrimitive } from '@hamur/ui-react/tooltip'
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

// Format: { THEME_NAME: CSS_SELECTOR }
const THEMES = { light: '', dark: '.dark' } as const

// The plot area's inset. Unovis's auto margin is off, so the axes draw into this margin and the
// tooltip layer, positioned from the same numbers, covers exactly the plot.
const MARGIN = { top: 8, right: 12, bottom: 24, left: 40 }

export type ChartConfig = Record<
  string,
  {
    label?: React.ReactNode
    icon?: React.ComponentType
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

const ChartContext = React.createContext<ChartContextProps | null>(null)

// Unovis touches the DOM as it is evaluated, so it loads when a chart mounts.
const unovis = browserModule(() => import('./chart-unovis.client'))

function useChart() {
  const context = React.useContext(ChartContext)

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

function textOf(node: React.ReactNode, fallback: string) {
  return typeof node === 'string' || typeof node === 'number' ? String(node) : fallback
}

/**
 * The chart: the config's colours as `--color-<key>`, a Unovis XY container for the marks and
 * axes (its children), the legend and a table view of `data`. Each datum's x is its position:
 * give the Unovis components `x={(_, i) => i}`. Unovis loads after mount: the root's
 * `data-state` is `loading`, then `ready` or `failed`.
 */
function ChartContainer({
  id,
  className,
  children,
  config,
  data,
  index,
  margin,
  onLoadError,
  ...props
}: React.ComponentProps<'div'> & {
  config: ChartConfig
  /** The chart's data, one object per x position. */
  data: readonly ChartDatum[]
  /** The key of each datum's label: the x axis category, the tooltip's title, the table's rows. */
  index: string
  /** The plot area's inset in pixels, where the axes draw. */
  margin?: ChartMargin
  /** Called when Unovis fails to load; without it the error goes to `reportError`. */
  onLoadError?: (error: unknown) => void
}) {
  const [state, setState] = React.useState<'loading' | 'ready' | 'failed'>()
  React.useEffect(() => {
    let mounted = true
    setState('loading')
    unovis.load().then(
      () => {
        if (mounted) setState('ready')
      },
      (error: unknown) => {
        if (!mounted) return
        setState('failed')
        ;(onLoadError ?? reportError)(error)
      },
    )
    return () => {
      mounted = false
    }
  }, [])
  const library = state === 'ready' ? unovis.module : undefined
  const uniqueId = React.useId()
  const chartId = `chart-${id ?? uniqueId.replace(/:/g, '')}`
  const inset = { ...MARGIN, ...margin }
  const series = seriesOf(config)
  // A legend is a sibling of the plot, not one of its children; one is added for two or more series
  // when the children have none.
  const nodes = React.Children.toArray(children)
  const legends = nodes.filter((node) => React.isValidElement(node) && node.type === ChartLegend)
  const marks = nodes.filter((node) => !legends.includes(node))

  return (
    <ChartContext.Provider value={{ config, data, index, margin: inset }}>
      <div
        data-slot="chart"
        data-chart={chartId}
        data-state={state}
        className={cn(chartContainerClassName, className)}
        {...props}
      >
        <ChartStyle id={chartId} config={config} />
        {library ? (
          <library.VisXYContainer
            data={data as ChartDatum[]}
            margin={inset}
            autoMargin={false}
            // Datum i spans [i - 0.5, i + 0.5]: bars and points sit at the centre of equal columns.
            xDomain={[-0.5, data.length - 0.5]}
            bleed={{ left: 0, right: 0 }}
            className={chartPlotClassName}
          >
            {marks}
          </library.VisXYContainer>
        ) : (
          <div className={chartPlotClassName}>{marks}</div>
        )}
        {legends.length > 0 ? (
          legends
        ) : series.length > 1 ? (
          <ChartLegend content={<ChartLegendContent />} />
        ) : null}
        <table data-slot="chart-table" className={chartTableClassName}>
          <thead>
            <tr>
              <th scope="col">{config[index]?.label ?? index}</th>
              {series.map((item) => (
                <th key={item.dataKey} scope="col">
                  {config[item.dataKey]?.label ?? item.dataKey}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map((datum, row) => (
              <tr key={row}>
                <th scope="row">{formatValue(datum[index])}</th>
                {series.map((item) => (
                  <td key={item.dataKey}>{formatValue(datum[item.dataKey])}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ChartContext.Provider>
  )
}

const ChartStyle = ({ id, config }: { id: string; config: ChartConfig }) => {
  // A series without `color` or `theme` takes the next of the five chart tokens.
  const colorConfig = Object.entries(config).map(([key, itemConfig], position) => [
    key,
    itemConfig.theme ??
      itemConfig.color ??
      (position < 5 ? `var(--chart-${position + 1})` : undefined),
  ]) as [string, string | Record<keyof typeof THEMES, string> | undefined][]

  if (!colorConfig.some(([, color]) => color)) {
    return null
  }

  return (
    <style
      dangerouslySetInnerHTML={{
        __html: Object.entries(THEMES)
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
          .join('\n'),
      }}
    />
  )
}

type ChartTooltipItem = ChartSeries & { value: unknown; payload: ChartDatum }

/**
 * The tooltip, on Base UI's Tooltip: one column per datum over the plot area, a toolbar of
 * buttons (Tab reaches it, the arrow keys move between data), each a trigger that opens the
 * tooltip on hover and on keyboard focus with every series at that x.
 */
function ChartTooltip({
  content = <ChartTooltipContent />,
  cursor = 'band',
  className,
  style,
  'aria-label': ariaLabel = 'Chart data',
  ...props
}: Omit<ToolbarPrimitive.Root.Props, 'content'> & {
  /** The tooltip's content, given `active`, `payload` and `label` for the datum. */
  content?: React.ReactElement<ChartTooltipContentProps>
  /** What marks the datum under the pointer or focus: a shaded column, a hairline, or nothing. */
  cursor?: 'band' | 'line' | false
}) {
  const { config, data, index, margin } = useChart()
  const series = seriesOf(config)
  const itemsOf = (datum: ChartDatum): ChartTooltipItem[] =>
    series
      .filter((item) => datum[item.dataKey] !== undefined)
      .map((item) => ({
        ...item,
        value: datum[item.dataKey],
        payload: datum,
      }))

  return (
    <TooltipPrimitive.Root>
      {({ payload }) => {
        // The column of the trigger that opened the tooltip.
        const position = payload as number | undefined
        return (
          <React.Fragment>
            <ToolbarPrimitive.Root
              data-slot="chart-tooltip"
              aria-label={ariaLabel}
              className={cn(chartTooltipClassName, className)}
              style={{
                top: margin.top,
                right: margin.right,
                bottom: margin.bottom,
                left: margin.left,
                gridTemplateColumns: `repeat(${data.length}, minmax(0, 1fr))`,
                ...style,
              }}
              {...props}
            >
              {data.map((datum, column) => (
                <TooltipPrimitive.Trigger
                  key={column}
                  payload={column}
                  delay={0}
                  closeDelay={0}
                  render={<ToolbarPrimitive.Button />}
                  data-slot="chart-tooltip-trigger"
                  aria-label={[
                    formatValue(datum[index]),
                    ...itemsOf(datum).map(
                      (item) =>
                        `${textOf(config[item.dataKey]?.label, item.dataKey)} ${formatValue(item.value)}`,
                    ),
                  ].join(', ')}
                  className={cn(
                    chartTooltipTriggerClassName,
                    cursor === 'band' && chartTooltipCursorBandClassName,
                    cursor === 'line' && chartTooltipCursorLineClassName,
                  )}
                />
              ))}
            </ToolbarPrimitive.Root>
            <TooltipPrimitive.Portal>
              <TooltipPrimitive.Positioner
                side="top"
                sideOffset={8}
                className={chartTooltipPositionerClassName}
              >
                <TooltipPrimitive.Popup
                  data-slot="chart-tooltip-popup"
                  className={chartTooltipPopupClassName}
                >
                  {position !== undefined && data[position]
                    ? React.cloneElement(content, {
                        active: true,
                        payload: itemsOf(data[position]),
                        label: data[position][index],
                      })
                    : null}
                </TooltipPrimitive.Popup>
              </TooltipPrimitive.Positioner>
            </TooltipPrimitive.Portal>
          </React.Fragment>
        )
      }}
    </TooltipPrimitive.Root>
  )
}

type ChartTooltipContentProps = React.ComponentProps<'div'> & {
  active?: boolean
  payload?: ChartTooltipItem[]
  label?: unknown
  hideLabel?: boolean
  hideIndicator?: boolean
  indicator?: 'line' | 'dot' | 'dashed'
  labelFormatter?: (label: React.ReactNode, payload: ChartTooltipItem[]) => React.ReactNode
  labelClassName?: string
  formatter?: (
    value: unknown,
    name: string,
    item: ChartTooltipItem,
    index: number,
    payload: ChartDatum,
  ) => React.ReactNode
  color?: string
  nameKey?: string
  labelKey?: string
}

function ChartTooltipContent({
  active,
  payload,
  className,
  indicator = 'dot',
  hideLabel = false,
  hideIndicator = false,
  label,
  labelFormatter,
  labelClassName,
  formatter,
  color,
  nameKey,
  labelKey,
  ...props
}: ChartTooltipContentProps) {
  const { config } = useChart()

  if (!active || !payload?.length) {
    return null
  }

  const [first] = payload
  const labelValue = labelKey ? first.payload[labelKey] : label
  const value =
    typeof labelValue === 'string'
      ? (config[labelValue]?.label ?? labelValue)
      : labelValue == null
        ? null
        : formatValue(labelValue)
  const tooltipLabel =
    hideLabel || (!value && !labelFormatter) ? null : (
      <div className={cn(chartTooltipLabelClassName, labelClassName)}>
        {labelFormatter ? labelFormatter(value, payload) : value}
      </div>
    )
  const nestLabel = payload.length === 1 && indicator !== 'dot'

  return (
    <div
      data-slot="chart-tooltip-content"
      className={cn(chartTooltipContentClassName, className)}
      {...props}
    >
      {!nestLabel ? tooltipLabel : null}
      <div className={chartTooltipListClassName}>
        {payload.map((item, position) => {
          const key = nameKey ? String(item.payload[nameKey] ?? item.dataKey) : item.dataKey
          const itemConfig = config[key] ?? config[item.dataKey]
          const indicatorColor = color ?? item.color

          return (
            <div
              key={item.dataKey}
              className={cn(
                chartTooltipItemClassName,
                indicator === 'dot' && chartTooltipItemDotClassName,
              )}
            >
              {formatter && item.value !== undefined ? (
                formatter(item.value, item.name, item, position, item.payload)
              ) : (
                <React.Fragment>
                  {itemConfig?.icon ? (
                    <itemConfig.icon />
                  ) : (
                    !hideIndicator && (
                      <div
                        data-slot="chart-tooltip-indicator"
                        className={cn(
                          chartTooltipIndicatorClassName,
                          indicator === 'dot' && chartTooltipIndicatorDotClassName,
                          indicator === 'line' && chartTooltipIndicatorLineClassName,
                          indicator === 'dashed' && chartTooltipIndicatorDashedClassName,
                          nestLabel &&
                            indicator === 'dashed' &&
                            chartTooltipIndicatorNestedDashedClassName,
                        )}
                        style={
                          {
                            '--color-bg': indicatorColor,
                            '--color-border': indicatorColor,
                          } as React.CSSProperties
                        }
                      />
                    )
                  )}
                  <div
                    className={cn(
                      chartTooltipValueRowClassName,
                      nestLabel
                        ? chartTooltipValueRowNestedClassName
                        : chartTooltipValueRowFlatClassName,
                    )}
                  >
                    <div className={chartTooltipListClassName}>
                      {nestLabel ? tooltipLabel : null}
                      <span className={chartTooltipNameClassName}>
                        {itemConfig?.label ?? item.name}
                      </span>
                    </div>
                    {item.value != null && (
                      <span className={chartTooltipValueClassName}>{formatValue(item.value)}</span>
                    )}
                  </div>
                </React.Fragment>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

type ChartLegendItem = ChartSeries & { value: string }

/**
 * The legend, below the plot (or above it, with `verticalAlign="top"`); for one series there is
 * none, the chart's title names it.
 */
function ChartLegend({
  content = <ChartLegendContent />,
  verticalAlign = 'bottom',
}: {
  /** The legend's content, given `payload` (one item per series) and `verticalAlign`. */
  content?: React.ReactElement<ChartLegendContentProps>
  verticalAlign?: 'top' | 'bottom'
}) {
  const { config } = useChart()
  const series = seriesOf(config)

  if (series.length < 2) {
    return null
  }

  return React.cloneElement(content, {
    payload: series.map((item) => ({ ...item, value: item.dataKey })),
    verticalAlign: content.props.verticalAlign ?? verticalAlign,
  })
}

type ChartLegendContentProps = React.ComponentProps<'div'> & {
  hideIcon?: boolean
  nameKey?: string
  payload?: ChartLegendItem[]
  verticalAlign?: 'top' | 'bottom'
}

function ChartLegendContent({
  className,
  hideIcon = false,
  payload,
  verticalAlign = 'bottom',
  nameKey,
  ...props
}: ChartLegendContentProps) {
  const { config } = useChart()

  if (!payload?.length) {
    return null
  }

  return (
    <div
      data-slot="chart-legend-content"
      className={cn(
        chartLegendContentClassName,
        verticalAlign === 'top'
          ? chartLegendContentTopClassName
          : chartLegendContentBottomClassName,
        className,
      )}
      {...props}
    >
      {payload.map((item) => {
        const itemConfig = config[nameKey ?? item.dataKey]

        return (
          <div key={item.dataKey} className={chartLegendItemClassName}>
            {itemConfig?.icon && !hideIcon ? (
              <itemConfig.icon />
            ) : (
              <div
                data-slot="chart-legend-indicator"
                className={chartLegendIndicatorClassName}
                style={{ backgroundColor: item.color }}
              />
            )}
            {itemConfig?.label}
          </div>
        )
      })}
    </div>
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
