<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    AnnouncementBanner as AnnouncementBannerPrimitive,
    type AnnouncementBannerCloseProps,
  } from '@hamur/ui-svelte/announcement-banner'
  import { announcementBannerCloseClassName } from '../../styles/announcement-banner.ts'
  import { cn } from '../../styles/utils.ts'
  import type { VariantProps } from 'class-variance-authority'
  import { buttonVariants } from '../button'

  type ButtonVariants = VariantProps<typeof buttonVariants>

  let {
    ref = $bindable(null),
    class: className,
    variant = 'ghost',
    size = 'icon-sm',
    ...restProps
  }: AnnouncementBannerCloseProps & { class?: ClassValue } & ButtonVariants = $props()
</script>

<AnnouncementBannerPrimitive.Close
  bind:ref
  data-slot="announcement-banner-item-close"
  class={cn(buttonVariants({ variant, size }), announcementBannerCloseClassName, className)}
  {...restProps}
/>
