<script setup lang="ts">
import { Stories } from '@hamur/ui-vue/stories'
import { play } from './_play'

const STORIES = [
  { title: 'Dusk at the harbor', text: 'The last ferry leaves at half past nine.', look: 'dusk' },
  { title: 'Trams of the old town', text: 'Line 28 climbs past the cathedral.', look: 'tram' },
  {
    title: 'Market morning',
    text: 'Stalls open at seven, the fish is gone by ten.',
    look: 'market',
    duration: 8000,
    link: 'See the stalls',
  },
]
</script>

<template>
  <Stories.Root class="stories" aria-label="Lisbon" :count="STORIES.length" v-bind="play('Root')">
    <div class="stories-chrome">
      <Stories.Progress class="stories-progress" v-bind="play('Progress')">
        <Stories.ProgressSegment
          v-for="(story, index) in STORIES"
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
        v-for="(story, index) in STORIES"
        :key="story.title"
        :class="['stories-slide', `stories-slide-${story.look}`]"
        :index="index"
        :duration="story.duration"
        v-bind="play('Item')"
      >
        <p class="stories-heading">{{ story.title }}</p>
        <p class="stories-text">{{ story.text }}</p>
        <a v-if="story.link" class="stories-link" href="#route">{{ story.link }}</a>
      </Stories.Item>
    </Stories.Viewport>
    <Stories.Previous class="stories-zone stories-zone-back" v-bind="play('Previous')" />
    <Stories.Next class="stories-zone stories-zone-forward" v-bind="play('Next')" />
  </Stories.Root>
</template>
