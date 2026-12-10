<script setup lang="ts">
import { ref, useTemplateRef } from 'vue'
import { Tour, type TourRootActions, type TourStep } from '@hamur/ui-vue/tour'

interface Copy {
  title: string
  body: string
}

const open = ref(false)
const step = ref('compose')
const actionsRef: { current: TourRootActions | null } = { current: null }
const compose = useTemplateRef<HTMLButtonElement>('compose')
const labels = useTemplateRef<HTMLButtonElement>('labels')
const archive = useTemplateRef<HTMLButtonElement>('archive')
const steps: TourStep<Copy>[] = [
  {
    id: 'compose',
    target: () => compose.value,
    data: { title: 'Compose', body: 'Write a new message.' },
  },
  {
    id: 'labels',
    target: () => labels.value,
    data: { title: 'Labels', body: 'Sort messages under labels of your own.' },
  },
  {
    id: 'archive',
    target: () => archive.value,
    data: { title: 'Archive', body: 'Clear the inbox without deleting anything.' },
  },
]
const copy = (shown: TourStep | null) => shown?.data as Copy | undefined
const show = (id: string) => {
  step.value = id
  open.value = true
}
</script>

<template>
  <div class="tour-page">
    <ol class="tour-steps" aria-label="Tour steps">
      <li v-for="item in steps" :key="item.id">
        <button
          type="button"
          class="tour-step"
          :aria-current="item.id === step ? 'step' : undefined"
          @click="show(item.id)"
        >
          {{ item.data?.title }}
        </button>
      </li>
    </ol>
    <div class="tour-toolbar">
      <button type="button" class="button" @click="actionsRef.current?.start('compose')">
        Restart
      </button>
      <p class="muted">{{ open ? 'Open' : 'Closed' }}. Step: {{ step }}.</p>
    </div>
    <div class="tour-toolbar">
      <button ref="compose" type="button" class="button">Compose</button>
      <button ref="labels" type="button" class="button">Labels</button>
      <button ref="archive" type="button" class="button">Archive</button>
    </div>
    <Tour.Root
      v-model:open="open"
      v-model:step="step"
      :steps="steps"
      :actions-ref="actionsRef"
      :modal="false"
      v-slot="{ step: shown }"
    >
      <Tour.Portal>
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
            <Tour.Title class="popover-title">{{ copy(shown)?.title }}</Tour.Title>
            <Tour.Description class="muted">{{ copy(shown)?.body }}</Tour.Description>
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
