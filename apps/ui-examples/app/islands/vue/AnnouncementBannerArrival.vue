<script setup lang="ts">
import { computed, ref } from 'vue'
import { AnnouncementBanner } from '@hamur/ui-vue/announcement-banner'
import { play } from './_play'

const WELCOME = { value: 'welcome' }
const DELAY = { value: 'delay', priority: 1, announcement: 'Deliveries are running late today.' }

const late = ref(false)
const dismissed = ref<readonly string[]>([])
const publish = ref<HTMLButtonElement | null>(null)
const items = computed(() => (late.value ? [WELCOME, DELAY] : [WELCOME]))
const finalFocus = () => publish.value

function startOver() {
  late.value = false
  dismissed.value = []
}
</script>

<template>
  <div class="announcement-banner-page">
    <AnnouncementBanner.Root
      class="announcement-banner"
      :items="items"
      :dismissed="dismissed"
      @dismissed-change="(next: readonly string[]) => (dismissed = next)"
      :final-focus="finalFocus"
      v-bind="play('Root')"
    >
      <AnnouncementBanner.Status v-bind="play('Status')" />
      <AnnouncementBanner.Region class="announcement-banner-region" v-bind="play('Region')">
        <AnnouncementBanner.Item
          class="announcement-banner-item"
          value="welcome"
          v-bind="play('Item')"
        >
          <p class="announcement-banner-text">We now deliver on Saturdays.</p>
          <AnnouncementBanner.Close class="announcement-banner-close" v-bind="play('Close')">
            <svg class="announcement-banner-svg" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M4 4l8 8M12 4l-8 8" />
            </svg>
          </AnnouncementBanner.Close>
        </AnnouncementBanner.Item>
        <AnnouncementBanner.Item
          class="announcement-banner-item"
          v-if="late"
          value="delay"
          v-bind="play('Item')"
        >
          <p class="announcement-banner-text">Deliveries are running late today.</p>
          <AnnouncementBanner.Close class="announcement-banner-close" v-bind="play('Close')">
            <svg class="announcement-banner-svg" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M4 4l8 8M12 4l-8 8" />
            </svg>
          </AnnouncementBanner.Close>
        </AnnouncementBanner.Item>
      </AnnouncementBanner.Region>
    </AnnouncementBanner.Root>
    <div class="announcement-banner-body">
      <button ref="publish" type="button" class="announcement-banner-button" @click="late = true">
        Publish a delay
      </button>
      <button type="button" class="announcement-banner-button" @click="startOver">
        Start over
      </button>
      <p class="announcement-banner-note">
        Dismissed: {{ dismissed.length ? dismissed.join(', ') : 'none' }}
      </p>
    </div>
  </div>
</template>
