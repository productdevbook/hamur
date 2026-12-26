<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import {
  AnnouncementBanner as AnnouncementBannerPrimitive,
  type AnnouncementBannerMessage,
} from '@hamur/ui-vue/announcement-banner'
import { announcementBannerStatusClassName } from '../../styles/announcement-banner.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <AnnouncementBannerPrimitive.Status
    data-slot="announcement-banner-status"
    :class="cn(announcementBannerStatusClassName, props.class)"
  >
    <slot />
  </AnnouncementBannerPrimitive.Status>
</template>
