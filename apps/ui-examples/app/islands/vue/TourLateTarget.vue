<script setup lang="ts">
import { onBeforeUnmount, ref, useTemplateRef } from 'vue'
import { Tour, type TourStep } from '@hamur/ui-vue/tour'

interface Copy {
  title: string
  body: string
}

const BARS = [40, 65, 50, 80, 95, 70]
const report = ref<'none' | 'loading' | 'loaded'>('none')
let timeout: ReturnType<typeof setTimeout> | undefined
const load = useTemplateRef<HTMLButtonElement>('load')
const chart = useTemplateRef<HTMLDivElement>('chart')
const steps: TourStep<Copy>[] = [
  {
    id: 'load',
    target: () => load.value,
    data: { title: 'Load a report', body: 'Next loads the report; the tour waits for its chart.' },
  },
  {
    id: 'chart',
    target: () => chart.value,
    data: { title: 'Revenue by month', body: 'Each bar is one month of the last half year.' },
  },
]
const copy = (step: TourStep | null) => step?.data as Copy | undefined
const startLoading = () => {
  if (report.value !== 'none') return
  report.value = 'loading'
  timeout = setTimeout(() => (report.value = 'loaded'), 1500)
}
const onOpenChange = (open: boolean) => {
  if (!open) return
  clearTimeout(timeout)
  report.value = 'none'
}
const onStepChange = (id: string) => {
  if (id === 'chart') startLoading()
}
onBeforeUnmount(() => clearTimeout(timeout))
</script>

<template>
  <div class="tour-page">
    <div class="tour-toolbar">
      <button ref="load" type="button" class="button" @click="startLoading">Load report</button>
    </div>
    <div
      v-if="report === 'loaded'"
      ref="chart"
      class="tour-chart"
      role="img"
      aria-label="Revenue by month"
    >
      <span
        v-for="(height, index) in BARS"
        :key="index"
        class="tour-bar"
        :style="{ height: `${height}%` }"
      />
    </div>
    <p v-else class="muted">
      {{ report === 'loading' ? 'Loading the chart…' : 'No report loaded.' }}
    </p>
    <Tour.Root
      :steps="steps"
      @open-change="onOpenChange"
      @step-change="onStepChange"
      v-slot="{ step }"
    >
      <Tour.Trigger class="button">Show me around</Tour.Trigger>
      <Tour.Portal>
        <Tour.Backdrop class="backdrop" />
        <Tour.Spotlight class="tour-spotlight" />
        <Tour.Positioner class="tour-positioner">
          <Tour.Popup class="popover tour-popup">
            <Tour.Arrow class="arrow" />
            <div class="tour-head">
              <Tour.Progress class="tour-progress" />
              <Tour.Close class="tour-close" aria-label="Close tour">
                <svg class="tour-icon" viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M4 4l8 8M12 4l-8 8" />
                </svg>
              </Tour.Close>
            </div>
            <Tour.Title class="popover-title">{{ copy(step)?.title }}</Tour.Title>
            <Tour.Description class="muted">{{ copy(step)?.body }}</Tour.Description>
            <div class="tour-footer">
              <Tour.Previous class="button" />
              <Tour.Next class="button" />
            </div>
          </Tour.Popup>
        </Tour.Positioner>
      </Tour.Portal>
    </Tour.Root>
  </div>
</template>
