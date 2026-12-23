<script lang="ts">
  import { AnnouncementBanner } from '@hamur/ui-svelte/announcement-banner'
  import { play } from './_play'

  const WELCOME = { value: 'welcome' }
  const DELAY = { value: 'delay', priority: 1, announcement: 'Deliveries are running late today.' }

  let late = $state(false)
  let dismissed = $state.raw<readonly string[]>([])
  let publish = $state<HTMLButtonElement | null>(null)
</script>

<div class="announcement-banner-page">
  <AnnouncementBanner.Root class="announcement-banner" items={late ? [WELCOME, DELAY] : [WELCOME]} {dismissed} finalFocus={() => publish} {...play('Root', { onDismissedChange: (next: readonly string[]) => (dismissed = next) })}>
    <AnnouncementBanner.Status {...play('Status')} />
    <AnnouncementBanner.Region class="announcement-banner-region" {...play('Region')}>
      <AnnouncementBanner.Item class="announcement-banner-item" value="welcome" {...play('Item')}>
        <p class="announcement-banner-text">We now deliver on Saturdays.</p>
        <AnnouncementBanner.Close class="announcement-banner-close" {...play('Close')}>
          <svg class="announcement-banner-svg" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg>
        </AnnouncementBanner.Close>
      </AnnouncementBanner.Item>
      {#if late}
        <AnnouncementBanner.Item class="announcement-banner-item" value="delay" {...play('Item')}>
          <p class="announcement-banner-text">Deliveries are running late today.</p>
          <AnnouncementBanner.Close class="announcement-banner-close" {...play('Close')}>
            <svg class="announcement-banner-svg" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg>
          </AnnouncementBanner.Close>
        </AnnouncementBanner.Item>
      {/if}
    </AnnouncementBanner.Region>
  </AnnouncementBanner.Root>
  <div class="announcement-banner-body">
    <button bind:this={publish} type="button" class="announcement-banner-button" onclick={() => (late = true)}>
      Publish a delay
    </button>
    <button
      type="button"
      class="announcement-banner-button"
      onclick={() => {
        late = false
        dismissed = []
      }}
    >
      Start over
    </button>
    <p class="announcement-banner-note">Dismissed: {dismissed.length ? dismissed.join(', ') : 'none'}</p>
  </div>
</div>
