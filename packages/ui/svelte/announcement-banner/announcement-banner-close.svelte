<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    AnnouncementBanner as AnnouncementBannerPrimitive,
    type AnnouncementBannerCloseProps,
  } from '@hamur/ui-svelte/announcement-banner'
  import { announcementBannerCloseClassName } from '../../styles/announcement-banner.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: AnnouncementBannerCloseProps & { class?: ClassValue } = $props()
</script>

<AnnouncementBannerPrimitive.Close
  bind:ref
  data-slot="announcement-banner-item-close"
  class={cn(announcementBannerCloseClassName, className)}
  {...restProps}
/>
