<script setup lang="ts">
import { h, useTemplateRef } from 'vue'
import type { TourStep } from '@hamur/ui-vue/tour'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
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
  TourSkip,
  TourSpotlight,
  TourTitle,
  TourTrigger,
} from '@/components/ui/tour'

interface Copy {
  title: string
  body: string
}

const start = h(Button, { class: 'self-start' })
const page = useTemplateRef<HTMLDivElement>('page')
const target = (name: string) => () => page.value?.querySelector(`[data-target="${name}"]`) ?? null
const steps: TourStep<Copy>[] = [
  { id: 'welcome', data: { title: 'Welcome', body: 'Two stops show you around.' } },
  {
    id: 'upload',
    target: target('upload'),
    data: { title: 'Upload', body: 'Add files from your computer.' },
  },
  {
    id: 'search',
    target: target('search'),
    data: { title: 'Search', body: 'Find a file by its name.' },
  },
]
const copy = (step: TourStep | null) => step?.data as Copy | undefined
</script>

<template>
  <div ref="page" class="flex w-sm max-w-full flex-col gap-4">
    <div class="flex gap-2">
      <Button data-target="upload" variant="outline">Upload</Button>
      <Input data-target="search" aria-label="Search files" placeholder="Search files" />
    </div>
    <Tour :steps="steps" v-slot="{ step }">
      <TourTrigger :render="start">Start the tour</TourTrigger>
      <TourPortal>
        <TourBackdrop />
        <TourSpotlight />
        <TourPositioner>
          <TourPopup>
            <TourArrow />
            <TourProgress />
            <TourTitle>{{ copy(step)?.title }}</TourTitle>
            <TourDescription>{{ copy(step)?.body }}</TourDescription>
            <div class="flex gap-2">
              <TourSkip class="mr-auto" />
              <TourPrevious />
              <TourNext />
            </div>
          </TourPopup>
        </TourPositioner>
      </TourPortal>
    </Tour>
  </div>
</template>
