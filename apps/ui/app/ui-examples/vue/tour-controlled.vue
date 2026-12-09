<script setup lang="ts">
import { ref, useTemplateRef } from 'vue'
import type { TourStep } from '@hamur/ui-vue/tour'
import { Button } from '@/components/ui/button'
import {
  Tour,
  TourArrow,
  TourBackdrop,
  TourDescription,
  TourNext,
  TourPopup,
  TourPortal,
  TourPositioner,
  TourPrevious,
  TourProgress,
  TourSpotlight,
  TourTitle,
} from '@/components/ui/tour'

interface Copy {
  title: string
  body: string
}

const open = ref(false)
const step = ref('compose')
const page = useTemplateRef<HTMLDivElement>('page')
const target = (name: string) => () => page.value?.querySelector(`[data-target="${name}"]`) ?? null
const steps: TourStep<Copy>[] = [
  {
    id: 'compose',
    target: target('compose'),
    data: { title: 'Compose', body: 'Write a new message.' },
  },
  {
    id: 'archive',
    target: target('archive'),
    data: { title: 'Archive', body: 'Clear the inbox without deleting anything.' },
  },
]
const copy = (shown: TourStep | null) => shown?.data as Copy | undefined
</script>

<template>
  <div ref="page" class="flex flex-col items-start gap-4">
    <div class="flex gap-2">
      <Button data-target="compose" variant="outline">Compose</Button>
      <Button data-target="archive" variant="outline">Archive</Button>
    </div>
    <div class="flex items-center gap-3">
      <Button @click="open = true">Show me</Button>
      <p class="text-sm text-muted-foreground">{{ open ? 'Open' : 'Closed' }} at {{ step }}</p>
    </div>
    <Tour v-model:open="open" v-model:step="step" :steps="steps" v-slot="{ step: shown }">
      <TourPortal>
        <TourBackdrop />
        <TourSpotlight />
        <TourPositioner>
          <TourPopup>
            <TourArrow />
            <TourProgress />
            <TourTitle>{{ copy(shown)?.title }}</TourTitle>
            <TourDescription>{{ copy(shown)?.body }}</TourDescription>
            <div class="flex justify-end gap-2">
              <TourPrevious />
              <TourNext />
            </div>
          </TourPopup>
        </TourPositioner>
      </TourPortal>
    </Tour>
  </div>
</template>
