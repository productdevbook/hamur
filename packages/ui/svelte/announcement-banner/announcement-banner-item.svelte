<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    AnnouncementBanner as AnnouncementBannerPrimitive,
    type AnnouncementBannerItemProps,
  } from '@hamur/ui-svelte/announcement-banner'
  import { announcementBannerItemClassName } from '../../styles/announcement-banner.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: AnnouncementBannerItemProps & { class?: ClassValue } = $props()
</script>

<AnnouncementBannerPrimitive.Item
  bind:ref
  data-slot="announcement-banner-item"
  class={cn(announcementBannerItemClassName, className)}
  {...restProps}
/>
