<script lang="ts">
  import type { Snippet } from 'svelte'
  import { AnnouncementBanner } from '@hamur/ui-svelte/announcement-banner'
  import { Sticky } from '@hamur/ui-svelte/sticky'
  import { play } from './_play'

  const OUTAGE = { value: 'card-outage', priority: 1, dismissible: false }
  const WORKSHOP = { value: 'workshop' }

  let down = $state(true)
</script>

{#snippet headerElement({ children, ...props }: { children?: Snippet; [key: string]: unknown })}
  <header {...props}>{@render children?.()}</header>
{/snippet}

<div class="announcement-banner-frame" role="region" aria-label="Pinned announcement example" tabindex="0">
  <Sticky class="announcement-banner-layer">
    <AnnouncementBanner.Root class="announcement-banner" items={down ? [OUTAGE, WORKSHOP] : [WORKSHOP]} storageKey="announcement-banner-outage-example" {...play('Root')}>
      <AnnouncementBanner.Status {...play('Status')} />
      <AnnouncementBanner.Region class="announcement-banner-region" {...play('Region')}>
        {#if down}
          <AnnouncementBanner.Item class="announcement-banner-item" value="card-outage" {...play('Item')}>
            <p class="announcement-banner-text">Card payments are failing. Pay in cash.</p>
          </AnnouncementBanner.Item>
        {/if}
        <AnnouncementBanner.Item class="announcement-banner-item" value="workshop" {...play('Item')}>
          <p class="announcement-banner-text">A bread workshop opens in May.</p>
          <AnnouncementBanner.Close class="announcement-banner-close" {...play('Close')}>
            <svg class="announcement-banner-svg" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg>
          </AnnouncementBanner.Close>
        </AnnouncementBanner.Item>
      </AnnouncementBanner.Region>
    </AnnouncementBanner.Root>
  </Sticky>
  <Sticky class="announcement-banner-header announcement-banner-pinned" render={headerElement}>
    <strong>Bakery</strong>
  </Sticky>
  <div class="announcement-banner-body">
    <p class="announcement-banner-note">Scroll this frame: the banner and the header stack. The outage has no Close.</p>
    <button type="button" class="announcement-banner-button" onclick={() => (down = !down)}>
      {down ? 'Resolve the outage' : 'Report the outage again'}
    </button>
    <p class="announcement-banner-note">Orders leave the bakery before seven.</p>
    <p class="announcement-banner-note">Each loaf rests overnight.</p>
    <p class="announcement-banner-note">The rye keeps for a week in a paper bag.</p>
    <p class="announcement-banner-note">Buns are best the day they are made.</p>
    <p class="announcement-banner-note">Flour comes from a mill two towns away.</p>
    <p class="announcement-banner-note">Leftover bread becomes crumbs, never waste.</p>
  </div>
</div>
