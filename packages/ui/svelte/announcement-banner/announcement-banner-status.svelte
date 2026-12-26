<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    AnnouncementBanner as AnnouncementBannerPrimitive,
    type AnnouncementBannerStatusProps,
  } from '@hamur/ui-svelte/announcement-banner'
  import { announcementBannerStatusClassName } from '../../styles/announcement-banner.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: AnnouncementBannerStatusProps & { class?: ClassValue } = $props()
</script>

<AnnouncementBannerPrimitive.Status
  bind:ref
  data-slot="announcement-banner-status"
  class={cn(announcementBannerStatusClassName, className)}
  {...restProps}
/>
