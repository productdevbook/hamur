<script setup lang="ts">
import {
  AnnouncementBanner,
  AnnouncementBannerRegion,
  AnnouncementBannerItem,
  AnnouncementBannerClose,
  AnnouncementBannerStatus,
} from '@hamur/ui/vue/announcement-banner'
</script>

<template>
  <AnnouncementBanner
    class="max-w-md"
    :storage-key="null"
    :items="[{ value: 'hours' }, { value: 'sale' }]"
  >
    <AnnouncementBannerRegion>
      <AnnouncementBannerItem value="hours">
        <span>Our studio now opens at 9 am on Saturdays.</span>
        <AnnouncementBannerClose aria-label="Dismiss">×</AnnouncementBannerClose>
      </AnnouncementBannerItem>
      <AnnouncementBannerItem value="sale">
        <span>Workshop bookings open on Monday.</span>
        <AnnouncementBannerClose aria-label="Dismiss">×</AnnouncementBannerClose>
      </AnnouncementBannerItem>
    </AnnouncementBannerRegion>
    <AnnouncementBannerStatus> </AnnouncementBannerStatus>
  </AnnouncementBanner>
</template>
