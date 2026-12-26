<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import {
  AnnouncementBanner as AnnouncementBannerPrimitive,
  type AnnouncementBannerMessage,
} from '@hamur/ui-vue/announcement-banner'
import { announcementBannerCloseClassName } from '../../styles/announcement-banner.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <AnnouncementBannerPrimitive.Close
    data-slot="announcement-banner-item-close"
    :class="cn(announcementBannerCloseClassName, props.class)"
  >
    <slot />
  </AnnouncementBannerPrimitive.Close>
</template>
