import { createSignal, Show } from 'solid-js'
import { AnnouncementBanner } from '@hamur/ui-solid/announcement-banner'
import { play } from './_play'

const WELCOME = { value: 'welcome' }
const DELAY = { value: 'delay', priority: 1, announcement: 'Deliveries are running late today.' }

export default function AnnouncementBannerArrivalExample() {
  const [late, setLate] = createSignal(false)
  const [dismissed, setDismissed] = createSignal<readonly string[]>([])
  let publish: HTMLButtonElement | undefined
  return (
    <div class="announcement-banner-page">
      <AnnouncementBanner.Root
        class="announcement-banner"
        items={late() ? [WELCOME, DELAY] : [WELCOME]}
        dismissed={dismissed()}
        finalFocus={() => publish}
        {...play('Root', {
          onDismissedChange: (next: readonly string[]) => setDismissed(() => next),
        })}
      >
        <AnnouncementBanner.Status {...play('Status')} />
        <AnnouncementBanner.Region class="announcement-banner-region" {...play('Region')}>
          <AnnouncementBanner.Item
            class="announcement-banner-item"
            value="welcome"
            {...play('Item')}
          >
            <p class="announcement-banner-text">We now deliver on Saturdays.</p>
            <AnnouncementBanner.Close class="announcement-banner-close" {...play('Close')}>
              <svg class="announcement-banner-svg" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M4 4l8 8M12 4l-8 8" />
              </svg>
            </AnnouncementBanner.Close>
          </AnnouncementBanner.Item>
          <Show when={late()}>
            <AnnouncementBanner.Item
              class="announcement-banner-item"
              value="delay"
              {...play('Item')}
            >
              <p class="announcement-banner-text">Deliveries are running late today.</p>
              <AnnouncementBanner.Close class="announcement-banner-close" {...play('Close')}>
                <svg class="announcement-banner-svg" viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M4 4l8 8M12 4l-8 8" />
                </svg>
              </AnnouncementBanner.Close>
            </AnnouncementBanner.Item>
          </Show>
        </AnnouncementBanner.Region>
      </AnnouncementBanner.Root>
      <div class="announcement-banner-body">
        <button
          ref={(element: HTMLButtonElement) => (publish = element)}
          type="button"
          class="announcement-banner-button"
          onClick={() => setLate(true)}
        >
          Publish a delay
        </button>
        <button
          type="button"
          class="announcement-banner-button"
          onClick={() => {
            setLate(false)
            setDismissed([])
          }}
        >
          Start over
        </button>
        <p class="announcement-banner-note">
          Dismissed: {dismissed().length ? dismissed().join(', ') : 'none'}
        </p>
      </div>
    </div>
  )
}
