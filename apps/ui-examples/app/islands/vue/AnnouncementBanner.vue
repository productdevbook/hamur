<script setup lang="ts">
import { AnnouncementBanner } from '@hamur/ui-vue/announcement-banner'
import type { AnnouncementBannerActions } from '@hamur/ui-vue/announcement-banner'
import { play } from './_play'

const ITEMS = [{ value: 'autumn-menu' }, { value: 'sunday-pause', priority: 1 }]
const bannerActions: { current: AnnouncementBannerActions | null } = { current: null }
</script>

<template>
  <div class="announcement-banner-page">
    <AnnouncementBanner.Root
      class="announcement-banner"
      :items="ITEMS"
      storage-key="announcement-banner-example"
      :actions-ref="bannerActions"
      v-bind="play('Root')"
    >
      <AnnouncementBanner.Status v-bind="play('Status')" />
      <AnnouncementBanner.Region class="announcement-banner-region" v-bind="play('Region')">
        <AnnouncementBanner.Item
          class="announcement-banner-item"
          value="autumn-menu"
          v-bind="play('Item')"
        >
          <p class="announcement-banner-text">The autumn menu is here.</p>
          <AnnouncementBanner.Close class="announcement-banner-close" v-bind="play('Close')">
            <svg class="announcement-banner-svg" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M4 4l8 8M12 4l-8 8" />
            </svg>
          </AnnouncementBanner.Close>
        </AnnouncementBanner.Item>
        <AnnouncementBanner.Item
          class="announcement-banner-item"
          value="sunday-pause"
          v-bind="play('Item')"
        >
          <p class="announcement-banner-text">
            Orders pause on Sunday night. <a href="#announcement-banner-hours">Opening hours</a>
          </p>
          <AnnouncementBanner.Close class="announcement-banner-close" v-bind="play('Close')">
            <svg class="announcement-banner-svg" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M4 4l8 8M12 4l-8 8" />
            </svg>
          </AnnouncementBanner.Close>
        </AnnouncementBanner.Item>
      </AnnouncementBanner.Region>
    </AnnouncementBanner.Root>
    <header class="announcement-banner-header">
      <strong>Bakery</strong>
    </header>
    <div class="announcement-banner-body">
      <p id="announcement-banner-hours" class="announcement-banner-note">
        Open every day from seven. A dismissed message stays dismissed after a reload.
      </p>
      <button
        type="button"
        class="announcement-banner-button"
        @click="bannerActions.current?.reset()"
      >
        Show the messages again
      </button>
    </div>
  </div>
</template>
