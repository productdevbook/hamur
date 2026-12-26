<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import {
  AnnouncementBanner as AnnouncementBannerPrimitive,
  type AnnouncementBannerMessage,
} from '@hamur/ui-vue/announcement-banner'
import { announcementBannerRegionClassName } from '../../styles/announcement-banner.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <AnnouncementBannerPrimitive.Region
    data-slot="announcement-banner-region"
    :class="cn(announcementBannerRegionClassName, props.class)"
  >
    <slot />
  </AnnouncementBannerPrimitive.Region>
</template>
