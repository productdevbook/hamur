<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { AnnouncementBanner as AnnouncementBannerPrimitive } from '@hamur/ui-vue/announcement-banner'
import { announcementBannerCloseClassName } from '../../styles/announcement-banner.ts'
import { cn } from '../../styles/utils.ts'
import type { VariantProps } from 'class-variance-authority'
import { buttonVariants } from '../button'

type ButtonVariants = VariantProps<typeof buttonVariants>

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    variant?: ButtonVariants['variant']
    size?: ButtonVariants['size']
  }>(),
  { variant: 'ghost', size: 'icon-sm' },
)
</script>

<template>
  <AnnouncementBannerPrimitive.Close
    data-slot="announcement-banner-item-close"
    :class="
      cn(
        buttonVariants({ variant: props.variant, size: props.size }),
        announcementBannerCloseClassName,
        props.class,
      )
    "
  >
    <slot />
  </AnnouncementBannerPrimitive.Close>
</template>
