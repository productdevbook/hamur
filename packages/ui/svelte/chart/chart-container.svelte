<script lang="ts" module>
  import { browserModule } from '@hamur/ui-core/browser-module'
  import type { Axis, XYComponentCore, XYContainer, XYContainerConfigInterface } from '@unovis/ts'
  import { getContext, type Component } from 'svelte'

  // Unovis touches the DOM as it is evaluated, so it loads when a chart mounts.
  const unovis = browserModule(() => import('./chart-unovis.client'))

  // Format: { THEME_NAME: CSS_SELECTOR }
  export const THEMES = { light: '', dark: '.dark' } as const

  // The plot area's inset. Unovis's auto margin is off, so the axes draw into this margin and the
  // tooltip layer, positioned from the same numbers, covers exactly the plot.
  const MARGIN = { top: 8, right: 12, bottom: 24, left: 40 }

  export type ChartConfig = Record<
    string,
    {
      label?: string
      icon?: Component
    } & (
      | { color?: string; theme?: never }
      | { color?: never; theme: Record<keyof typeof THEMES, string> }
    )
  >

  export type ChartDatum = Record<string, unknown>

  type ChartMargin = { top?: number; right?: number; bottom?: number; left?: number }

  type ChartContextProps = {
    readonly config: ChartConfig
    readonly data: readonly ChartDatum[]
    readonly index: string
    readonly margin: Required<ChartMargin>
  }

  const CHART = Symbol('chart')

  export function useChart(): ChartContextProps {
    const context = getContext<ChartContextProps | undefined>(CHART)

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
  export type ChartSeries = { dataKey: string; name: string; color: string }

  export type ChartTooltipItem = ChartSeries & { value: unknown; payload: ChartDatum }

  export type ChartLegendItem = ChartSeries & { value: string }

  export function seriesOf(config: ChartConfig): ChartSeries[] {
    return Object.keys(config).map((key) => ({
      dataKey: key,
      name: key,
      color: `var(--color-${key})`,
    }))
  }

  export function formatValue(value: unknown) {
    return typeof value === 'number' ? value.toLocaleString() : String(value)
  }

  type PlotParameters<Datum> = {
    Container: typeof import('./chart-unovis.client').XYContainer | undefined
    config: XYContainerConfigInterface<Datum>
    data: Datum[]
  }

  // Unovis's XY container on the plot element, as `@unovis/svelte`'s would be (it supports Svelte 4
  // only): created once Unovis is loaded, given the new config and data on each update, destroyed
  // with the element.
  function xyContainer<Datum>(node: HTMLElement, parameters: PlotParameters<Datum>) {
    let chart: XYContainer<Datum> | undefined
    function draw({ Container, config, data }: PlotParameters<Datum>) {
      if (!Container) return
      if (chart) {
        chart.setData(data, true)
        chart.updateContainer(config)
      } else {
        chart = new Container<Datum>(node, config, data)
      }
    }
    draw(parameters)
    return {
      update: draw,
      destroy() {
        chart?.destroy()
      },
    }
  }
</script>

<script lang="ts" generics="TDatum extends ChartDatum">
  import { onMount, setContext, type Snippet } from 'svelte'
  import type { HTMLAttributes } from 'svelte/elements'
  import { chartContainerClassName, chartPlotClassName, chartTableClassName } from '../../styles/chart.ts'
  import { cn } from '../../styles/utils.ts'
  import ChartLegend from './chart-legend.svelte'
  import ChartStyle from './chart-style.svelte'

  // The chart: the config's colours as `--color-<key>`, a Unovis XY container for the marks and
  // axes (`components`, `xAxis`, `yAxis`), the tooltip layer (its children), the legend and a table
  // view of `data`. Each datum's x is its position: give the Unovis components `x: (_, i) => i`.
  // Unovis loads after mount: the root's `data-state` is `loading`, then `ready` or `failed`.
  let {
    ref = $bindable(null),
    id,
    class: className,
    children,
    legend,
    config,
    data,
    index,
    margin,
    components = [],
    xAxis,
    yAxis,
    onLoadError,
    ...restProps
  }: HTMLAttributes<HTMLDivElement> & {
    ref?: HTMLElement | null
    config: ChartConfig
    /** The chart's data, one object per x position. */
    data: readonly TDatum[]
    /** The key of each datum's label: the x axis category, the tooltip's title, the table's rows. */
    index: string
    /** The plot area's inset in pixels, where the axes draw. */
    margin?: ChartMargin
    /** Unovis's XY components (`GroupedBar`, `StackedBar`, `Line`, `Area`, …) for the marks. */
    components?: XYComponentCore<TDatum>[]
    xAxis?: Axis<TDatum>
    yAxis?: Axis<TDatum>
    /** The legend, a sibling of the plot: a `ChartLegend`. Two or more series get one by default. */
    legend?: Snippet
    /** Called when Unovis fails to load; without it the error goes to `reportError`. */
    onLoadError?: (error: unknown) => void
  } = $props()

  // The class, not the module: Svelte reads a symbol from what is assigned to state in development.
  let Container = $state.raw<typeof import('./chart-unovis.client').XYContainer>()
  let loadState = $state<'loading' | 'ready' | 'failed'>()

  onMount(() => {
    let mounted = true
    loadState = 'loading'
    unovis.load().then(
      (module) => {
        if (!mounted) return
        Container = module.XYContainer
        loadState = 'ready'
      },
      (error: unknown) => {
        if (!mounted) return
        loadState = 'failed'
        ;(onLoadError ?? reportError)(error)
      },
    )
    return () => {
      mounted = false
    }
  })

  const uniqueId = $props.id()
  const chartId = $derived(`chart-${id ?? uniqueId.replace(/:/g, '')}`)
  const inset = $derived({ ...MARGIN, ...margin })
  const series = $derived(seriesOf(config))

  setContext<ChartContextProps>(CHART, {
    get config() {
      return config
    },
    get data() {
      return data
    },
    get index() {
      return index
    },
    get margin() {
      return inset
    },
  })
</script>

<div
  bind:this={ref}
  data-slot="chart"
  data-chart={chartId}
  data-state={loadState}
  class={cn(chartContainerClassName, className)}
  {...restProps}
>
  <ChartStyle id={chartId} {config} />
  <div
    use:xyContainer={{
      Container,
      data: data as TDatum[],
      config: {
        components,
        xAxis,
        yAxis,
        margin: inset,
        autoMargin: false,
        // Datum i spans [i - 0.5, i + 0.5]: bars and points sit at the centre of equal columns.
        xDomain: [-0.5, data.length - 0.5],
        bleed: { left: 0, right: 0 },
      },
    }}
    class={chartPlotClassName}
  >
    {@render children?.()}
  </div>
  {#if legend}
    {@render legend()}
  {:else}
    <ChartLegend />
  {/if}
  <table data-slot="chart-table" class={chartTableClassName}>
    <thead>
      <tr>
        <th scope="col">{config[index]?.label ?? index}</th>
        {#each series as item (item.dataKey)}
          <th scope="col">{config[item.dataKey]?.label ?? item.dataKey}</th>
        {/each}
      </tr>
    </thead>
    <tbody>
      {#each data as datum, row (row)}
        <tr>
          <th scope="row">{formatValue(datum[index])}</th>
          {#each series as item (item.dataKey)}
            <td>{formatValue(datum[item.dataKey])}</td>
          {/each}
        </tr>
      {/each}
    </tbody>
  </table>
</div>
