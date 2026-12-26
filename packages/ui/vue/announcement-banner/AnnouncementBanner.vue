<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import {
  AnnouncementBanner as AnnouncementBannerPrimitive,
  type AnnouncementBannerMessage,
} from '@hamur/ui-vue/announcement-banner'
import { announcementBannerClassName } from '../../styles/announcement-banner.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{
  class?: HTMLAttributes['class']
  items: readonly AnnouncementBannerMessage[]
}>()
</script>

<template>
  <AnnouncementBannerPrimitive.Root
    :items="props.items"
    data-slot="announcement-banner"
    :class="cn(announcementBannerClassName, props.class)"
  >
    <slot />
  </AnnouncementBannerPrimitive.Root>
</template>
