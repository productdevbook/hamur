<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import {
  AnnouncementBanner as AnnouncementBannerPrimitive,
  type AnnouncementBannerMessage,
} from '@hamur/ui-vue/announcement-banner'
import { announcementBannerItemClassName } from '../../styles/announcement-banner.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class']; value: string }>()
</script>

<template>
  <AnnouncementBannerPrimitive.Item
    :value="props.value"
    data-slot="announcement-banner-item"
    :class="cn(announcementBannerItemClassName, props.class)"
  >
    <slot />
  </AnnouncementBannerPrimitive.Item>
</template>
