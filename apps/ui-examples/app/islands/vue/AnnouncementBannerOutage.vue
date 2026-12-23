<script setup lang="ts">
import { computed, h, ref } from 'vue'
import { AnnouncementBanner } from '@hamur/ui-vue/announcement-banner'
import { Sticky } from '@hamur/ui-vue/sticky'
import { play } from './_play'

const OUTAGE = { value: 'card-outage', priority: 1, dismissible: false }
const WORKSHOP = { value: 'workshop' }

const down = ref(true)
const items = computed(() => (down.value ? [OUTAGE, WORKSHOP] : [WORKSHOP]))
</script>

<template>
  <div
    class="announcement-banner-frame"
    role="region"
    aria-label="Pinned announcement example"
    tabindex="0"
  >
    <Sticky class="announcement-banner-layer">
      <AnnouncementBanner.Root
        class="announcement-banner"
        :items="items"
        storage-key="announcement-banner-outage-example"
        v-bind="play('Root')"
      >
        <AnnouncementBanner.Status v-bind="play('Status')" />
        <AnnouncementBanner.Region class="announcement-banner-region" v-bind="play('Region')">
          <AnnouncementBanner.Item
            class="announcement-banner-item"
            v-if="down"
            value="card-outage"
            v-bind="play('Item')"
          >
            <p class="announcement-banner-text">Card payments are failing. Pay in cash.</p>
          </AnnouncementBanner.Item>
          <AnnouncementBanner.Item
            class="announcement-banner-item"
            value="workshop"
            v-bind="play('Item')"
          >
            <p class="announcement-banner-text">A bread workshop opens in May.</p>
            <AnnouncementBanner.Close class="announcement-banner-close" v-bind="play('Close')">
              <svg class="announcement-banner-svg" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M4 4l8 8M12 4l-8 8" />
              </svg>
            </AnnouncementBanner.Close>
          </AnnouncementBanner.Item>
        </AnnouncementBanner.Region>
      </AnnouncementBanner.Root>
    </Sticky>
    <Sticky class="announcement-banner-header announcement-banner-pinned" :render="h('header')">
      <strong>Bakery</strong>
    </Sticky>
    <div class="announcement-banner-body">
      <p class="announcement-banner-note">
        Scroll this frame: the banner and the header stack. The outage has no Close.
      </p>
      <button type="button" class="announcement-banner-button" @click="down = !down">
        {{ down ? 'Resolve the outage' : 'Report the outage again' }}
      </button>
      <p class="announcement-banner-note">Orders leave the bakery before seven.</p>
      <p class="announcement-banner-note">Each loaf rests overnight.</p>
      <p class="announcement-banner-note">The rye keeps for a week in a paper bag.</p>
      <p class="announcement-banner-note">Buns are best the day they are made.</p>
      <p class="announcement-banner-note">Flour comes from a mill two towns away.</p>
      <p class="announcement-banner-note">Leftover bread becomes crumbs, never waste.</p>
    </div>
  </div>
</template>
