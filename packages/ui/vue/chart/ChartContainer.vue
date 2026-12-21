<script lang="ts">
import type { Component, FunctionalComponent, InjectionKey, VNode, VNodeChild } from 'vue'
import { cloneVNode, Comment, Fragment, h, inject, isVNode, renderSlot } from 'vue'
import { browserModule } from '@hamur/ui-core/browser-module'

// Unovis touches the DOM as it is evaluated, so it loads when a chart mounts.
const unovis = browserModule(() => import('./chart-unovis.client'))

/** What Unovis's `VisXYContainer` renders: the plot on the server and until Unovis loads. */
const PlotBox: FunctionalComponent = (_, { slots }) =>
  h('div', { 'data-vis-xy-container': '', class: 'unovis-xy-container' }, [
    renderSlot(slots, 'default'),
  ])

// Format: { THEME_NAME: CSS_SELECTOR }
export const THEMES = { light: '', dark: '.dark' } as const

// The plot area's inset. Unovis's auto margin is off, so the axes draw into this margin and the
// tooltip layer, positioned from the same numbers, covers exactly the plot.
const MARGIN = { top: 8, right: 12, bottom: 24, left: 40 }

export type ChartConfig = Record<
  string,
  {
    /** A string, or a component rendered in its place. */
    label?: string | Component
    icon?: Component
  } & (
    | { color?: string; theme?: never }
    | { color?: never; theme: Record<keyof typeof THEMES, string> }
  )
>

export type ChartDatum = Record<string, unknown>

export type ChartMargin = { top?: number; right?: number; bottom?: number; left?: number }

export interface ChartContextProps {
  readonly config: ChartConfig
  readonly data: readonly ChartDatum[]
  readonly index: string
  readonly margin: Required<ChartMargin>
}

const ChartKey: InjectionKey<ChartContextProps> = Symbol('ChartContext')

export function useChart(): ChartContextProps {
  const context = inject(ChartKey, null)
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

export function textOf(node: unknown, fallback: string) {
  return typeof node === 'string' || typeof node === 'number' ? String(node) : fallback
}

/** A config label or a formatter's result: a string as text, a component rendered. */
export function nodeOf(value: unknown): VNodeChild {
  if (value == null || typeof value === 'boolean') return null
  if (typeof value === 'string' || typeof value === 'number') return String(value)
  if (isVNode(value) || Array.isArray(value)) return value as VNodeChild
  return h(value as Component)
}

/** Renders `nodes` where it stands: what React writes as `{nodes}` in JSX. */
export const ChartNodes: FunctionalComponent<{ nodes: VNodeChild }> = (props) =>
  props.nodes as VNode

/**
 * A content part given as a VNode (`h(ChartTooltipContent, { indicator: 'line' })`, React's
 * element) or a component, rendered with `props` (React's `cloneElement`).
 */
export function withProps(content: VNode | Component, props: Record<string, unknown>) {
  return isVNode(content) ? cloneVNode(content, props) : h(content, props)
}

/** The slot's nodes, fragments (`v-for`, `v-if`) flattened and comments left out. */
function flatten(nodes: VNode[]): VNode[] {
  return nodes.flatMap((node) =>
    node.type === Fragment
      ? flatten(node.children as VNode[])
      : node.type === Comment
        ? []
        : [node],
  )
}

/**
 * A legend is a sibling of the plot, not one of its children: the `ChartLegend` children are
 * taken out of the marks, and the default one is added for two or more series when there is none.
 */
export function splitLegends(nodes: VNode[] | undefined, legend: Component) {
  const all = flatten(nodes ?? [])
  return {
    legends: all.filter((node) => node.type === legend),
    marks: all.filter((node) => node.type !== legend),
  }
}
</script>

<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { onBeforeUnmount, onMounted, provide, ref, shallowRef, useId } from 'vue'
import {
  chartContainerClassName,
  chartPlotClassName,
  chartTableClassName,
} from '../../styles/chart.ts'
import { cn } from '../../styles/utils.ts'
import ChartLegend from './ChartLegend.vue'
import ChartLegendContent from './ChartLegendContent.vue'
import ChartStyle from './ChartStyle.vue'
import ChartTooltip from './ChartTooltip.vue'

// The chart: the config's colours as `--color-<key>`, a Unovis XY container for the marks and axes
// (its slot), the legend and a table view of `data`. Each datum's x is its position: give the
// Unovis components `:x="(_, i) => i"`. Unovis loads after mount: the root's `data-state` is
// `loading`, then `ready` or `failed`; until it is `ready` the plot holds the tooltip alone.
const props = defineProps<{
  config: ChartConfig
  /** The chart's data, one object per x position. */
  data: readonly ChartDatum[]
  /** The key of each datum's label: the x axis category, the tooltip's title, the table's rows. */
  index: string
  /** The plot area's inset in pixels, where the axes draw. */
  margin?: ChartMargin
  id?: string
  class?: HTMLAttributes['class']
  /** Called when Unovis fails to load; without it the error goes to `reportError`. */
  onLoadError?: (error: unknown) => void
}>()

const library = shallowRef<typeof import('./chart-unovis.client')>()
const state = ref<'loading' | 'ready' | 'failed'>()
let mounted = false

onMounted(() => {
  mounted = true
  state.value = 'loading'
  unovis.load().then(
    (module) => {
      if (!mounted) return
      library.value = module
      state.value = 'ready'
    },
    (error: unknown) => {
      if (!mounted) return
      state.value = 'failed'
      ;(props.onLoadError ?? reportError)(error)
    },
  )
})
onBeforeUnmount(() => {
  mounted = false
})

// Unovis's parts inject their container, so until it loads each is written as they render: an
// empty div, named for an axis (the one with a `type`) or any other component.
const beforeLoad = (marks: VNode[]) =>
  marks.map((node) => {
    if (node.type === ChartTooltip || typeof node.type !== 'object') return node
    const axis = node.props?.type === 'x' || node.props?.type === 'y'
    return h('div', { [axis ? 'data-vis-axis' : 'data-vis-component']: '' })
  })

const uniqueId = useId()

const chartId = () => `chart-${props.id ?? uniqueId.replace(/[^\w-]/g, '')}`
const inset = () => ({ ...MARGIN, ...props.margin })

provide(ChartKey, {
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
    return inset()
  },
})
</script>

<template>
  <div
    data-slot="chart"
    :data-chart="chartId()"
    :data-state="state"
    :class="cn(chartContainerClassName, props.class)"
  >
    <ChartStyle :id="chartId()" :config="config" />
    <!-- One split of the slot per render: its marks go to the plot, its legends after it. -->
    <template v-for="parts in [splitLegends($slots.default?.(), ChartLegend)]" :key="0">
      <component
        :is="library.VisXYContainer"
        v-if="library"
        :data="data as ChartDatum[]"
        :margin="inset()"
        :auto-margin="false"
        :x-domain="[-0.5, data.length - 0.5]"
        :bleed="{ left: 0, right: 0 }"
        :class="chartPlotClassName"
      >
        <ChartNodes :nodes="parts.marks" />
      </component>
      <PlotBox v-else :class="chartPlotClassName">
        <ChartNodes :nodes="beforeLoad(parts.marks)" />
      </PlotBox>
      <ChartNodes v-if="parts.legends.length > 0" :nodes="parts.legends" />
      <ChartLegend v-else-if="seriesOf(config).length > 1" :content="h(ChartLegendContent)" />
    </template>
    <table data-slot="chart-table" :class="chartTableClassName">
      <thead>
        <tr>
          <th scope="col"><ChartNodes :nodes="nodeOf(config[index]?.label ?? index)" /></th>
          <th v-for="item in seriesOf(config)" :key="item.dataKey" scope="col">
            <ChartNodes :nodes="nodeOf(config[item.dataKey]?.label ?? item.dataKey)" />
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(datum, row) in data" :key="row">
          <th scope="row">{{ formatValue(datum[index]) }}</th>
          <td v-for="item in seriesOf(config)" :key="item.dataKey">
            {{ formatValue(datum[item.dataKey]) }}
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
