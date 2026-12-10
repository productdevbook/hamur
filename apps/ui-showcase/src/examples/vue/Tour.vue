<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { Tour, type TourStep } from '@hamur/ui-vue/tour'
import { play } from '../play'

interface Copy {
  title: string
  body: string
}

const newFile = useTemplateRef<HTMLButtonElement>('newFile')
const search = useTemplateRef<HTMLInputElement>('search')
const settings = useTemplateRef<HTMLElement>('settings')
const steps: TourStep<Copy>[] = [
  {
    id: 'new-file',
    target: () => newFile.value,
    data: { title: 'Create a file', body: 'Start a blank document from the toolbar.' },
  },
  {
    id: 'search',
    target: () => search.value,
    data: { title: 'Find anything', body: 'Search file names and their contents.' },
  },
  {
    id: 'settings',
    target: () => settings.value,
    side: 'top',
    data: { title: 'Your settings', body: 'Turn autosave and sharing on or off here.' },
  },
]
const copy = (step: TourStep | null) => step?.data as Copy | undefined
</script>

<template>
  <div class="tour-page">
    <div class="tour-toolbar">
      <button ref="newFile" type="button" class="button">New file</button>
      <input
        ref="search"
        class="input tour-search"
        aria-label="Search files"
        placeholder="Search files"
      />
    </div>
    <section ref="settings" class="tour-settings" aria-label="Settings">
      <label class="row"><input type="checkbox" checked />Autosave</label>
      <label class="row"><input type="checkbox" />Share with my team</label>
    </section>
    <Tour.Root :steps="steps" v-bind="play('Root')" v-slot="{ step }">
      <Tour.Trigger class="button" v-bind="play('Trigger')">Take the tour</Tour.Trigger>
      <Tour.Portal v-bind="play('Portal')">
        <Tour.Backdrop class="backdrop" v-bind="play('Backdrop')" />
        <Tour.Spotlight class="tour-spotlight" v-bind="play('Spotlight')" />
        <Tour.Positioner class="tour-positioner" v-bind="play('Positioner')">
          <Tour.Popup class="popover tour-popup" v-bind="play('Popup')">
            <Tour.Arrow class="arrow" v-bind="play('Arrow')" />
            <div class="tour-head">
              <Tour.Progress class="tour-progress" v-bind="play('Progress')" />
              <Tour.Close class="tour-close" aria-label="Close tour" v-bind="play('Close')">
                <svg class="tour-icon" viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M4 4l8 8M12 4l-8 8" />
                </svg>
              </Tour.Close>
            </div>
            <Tour.Title class="popover-title" v-bind="play('Title')">{{
              copy(step)?.title
            }}</Tour.Title>
            <Tour.Description class="muted" v-bind="play('Description')">{{
              copy(step)?.body
            }}</Tour.Description>
            <div class="tour-footer">
              <Tour.Skip class="tour-skip" v-bind="play('Skip')" />
              <Tour.Previous class="button" v-bind="play('Previous')" />
              <Tour.Next class="button" v-bind="play('Next')" />
            </div>
          </Tour.Popup>
        </Tour.Positioner>
      </Tour.Portal>
    </Tour.Root>
  </div>
</template>
