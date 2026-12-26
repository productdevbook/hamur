<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    AnnouncementBanner as AnnouncementBannerPrimitive,
    type AnnouncementBannerRegionProps,
  } from '@hamur/ui-svelte/announcement-banner'
  import { announcementBannerRegionClassName } from '../../styles/announcement-banner.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: AnnouncementBannerRegionProps & { class?: ClassValue } = $props()
</script>

<AnnouncementBannerPrimitive.Region
  bind:ref
  data-slot="announcement-banner-region"
  class={cn(announcementBannerRegionClassName, className)}
  {...restProps}
/>
