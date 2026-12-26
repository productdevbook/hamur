<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    AnnouncementBanner as AnnouncementBannerPrimitive,
    type AnnouncementBannerRootProps,
  } from '@hamur/ui-svelte/announcement-banner'
  import { announcementBannerClassName } from '../../styles/announcement-banner.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: AnnouncementBannerRootProps & { class?: ClassValue } = $props()
</script>

<AnnouncementBannerPrimitive.Root
  bind:ref
  data-slot="announcement-banner"
  class={cn(announcementBannerClassName, className)}
  {...restProps}
/>
