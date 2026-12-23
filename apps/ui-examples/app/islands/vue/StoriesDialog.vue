<script setup lang="ts">
import { computed, ref } from 'vue'
import { Dialog } from '@hamur/ui-vue/dialog'
import { Stories } from '@hamur/ui-vue/stories'
import { play } from './_play'

const PEOPLE = [
  {
    name: 'Ana',
    stories: [
      { title: 'Dusk at the harbor', text: 'The last ferry leaves late.', look: 'dusk' },
      { title: 'Trams of the old town', text: 'Line 28 climbs the hill.', look: 'tram' },
    ],
  },
  {
    name: 'Bo',
    stories: [
      { title: 'Market morning', text: 'Stalls open at seven.', look: 'market' },
      { title: 'Lanterns by the river', text: 'The night market closes at one.', look: 'dusk' },
    ],
  },
]
const open = ref(false)
const current = ref(0)
const first = ref(0)
const seen = ref<string[]>([])
const person = computed(() => PEOPLE[current.value])

function show(index: number) {
  const unseen = PEOPLE[index].stories.findIndex((story) => !seen.value.includes(story.title))
  first.value = Math.max(0, unseen)
  current.value = index
  open.value = true
}
function onComplete() {
  if (current.value < PEOPLE.length - 1) show(current.value + 1)
  else open.value = false
}
function onStartReached() {
  if (current.value > 0) show(current.value - 1)
}
</script>

<template>
  <Dialog.Root :open="open" @open-change="open = $event">
    <div class="stories-tray">
      <button
        v-for="(each, index) in PEOPLE"
        :key="each.name"
        type="button"
        class="stories-avatar"
        :aria-label="`Stories by ${each.name}`"
        :data-seen="each.stories.every((story) => seen.includes(story.title)) ? '' : undefined"
        @click="show(index)"
      >
        {{ each.name }}
      </button>
    </div>
    <Dialog.Portal>
      <Dialog.Backdrop class="stories-backdrop" />
      <Dialog.Popup class="stories-popup">
        <Dialog.Title class="stories-title">Stories</Dialog.Title>
        <Stories.Root
          class="stories"
          :key="person.name"
          :aria-label="person.name"
          :count="person.stories.length"
          :default-value="first"
          @item-seen="seen.push(person.stories[$event].title)"
          @complete="onComplete"
          @start-reached="onStartReached"
          v-bind="play('Root')"
        >
          <div class="stories-chrome">
            <Stories.Progress class="stories-progress" v-bind="play('Progress')">
              <Stories.ProgressSegment
                v-for="(story, index) in person.stories"
                :key="story.title"
                class="stories-segment"
                :index="index"
                v-bind="play('ProgressSegment')"
              />
            </Stories.Progress>
            <div class="stories-controls">
              <Stories.AutoplayControl class="stories-control" v-bind="play('AutoplayControl')">
                <svg class="stories-icon-play" viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M5 3l8 5-8 5z" />
                </svg>
                <svg class="stories-icon-pause" viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M5 3v10M11 3v10" />
                </svg>
              </Stories.AutoplayControl>
            </div>
          </div>
          <Stories.Viewport class="stories-view" v-bind="play('Viewport')">
            <Stories.Item
              v-for="(story, index) in person.stories"
              :key="story.title"
              :class="['stories-slide', `stories-slide-${story.look}`]"
              :index="index"
              v-bind="play('Item')"
            >
              <p class="stories-heading">{{ story.title }}</p>
              <p class="stories-text">{{ story.text }}</p>
            </Stories.Item>
          </Stories.Viewport>
          <Stories.Previous class="stories-zone stories-zone-back" v-bind="play('Previous')" />
          <Stories.Next class="stories-zone stories-zone-forward" v-bind="play('Next')" />
        </Stories.Root>
        <Dialog.Close class="button">Close</Dialog.Close>
      </Dialog.Popup>
    </Dialog.Portal>
  </Dialog.Root>
</template>
