import { Component, computed, signal } from '@angular/core'
import { AnnouncementBanner } from '@hamur/ui-angular/announcement-banner'

const WELCOME = { value: 'welcome' }
const DELAY = { value: 'delay', priority: 1, announcement: 'Deliveries are running late today.' }

@Component({
  selector: 'announcement-banner-arrival-example',
  imports: [AnnouncementBanner],
  template: `
    <div class="announcement-banner-page">
      <div
        hamurAnnouncementBannerRoot
        class="announcement-banner"
        [items]="items()"
        [dismissed]="dismissed()"
        (dismissedChange)="dismissed.set($event.dismissed)"
        [finalFocus]="publish"
      >
        <div hamurAnnouncementBannerStatus></div>
        <section hamurAnnouncementBannerRegion class="announcement-banner-region">
          <div hamurAnnouncementBannerItem class="announcement-banner-item" value="welcome">
            <p class="announcement-banner-text">We now deliver on Saturdays.</p>
            <button hamurAnnouncementBannerClose class="announcement-banner-close">
              <svg class="announcement-banner-svg" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M4 4l8 8M12 4l-8 8" />
              </svg>
            </button>
          </div>
          @if (late()) {
            <div hamurAnnouncementBannerItem class="announcement-banner-item" value="delay">
              <p class="announcement-banner-text">Deliveries are running late today.</p>
              <button hamurAnnouncementBannerClose class="announcement-banner-close">
                <svg class="announcement-banner-svg" viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M4 4l8 8M12 4l-8 8" />
                </svg>
              </button>
            </div>
          }
        </section>
      </div>
      <div class="announcement-banner-body">
        <button #publish type="button" class="announcement-banner-button" (click)="late.set(true)">
          Publish a delay
        </button>
        <button type="button" class="announcement-banner-button" (click)="startOver()">
          Start over
        </button>
        <p class="announcement-banner-note">
          Dismissed: {{ dismissed().length ? dismissed().join(', ') : 'none' }}
        </p>
      </div>
    </div>
  `,
})
export default class Example {
  late = signal(false)
  dismissed = signal<readonly string[]>([])
  items = computed(() => (this.late() ? [WELCOME, DELAY] : [WELCOME]))

  startOver() {
    this.late.set(false)
    this.dismissed.set([])
  }
}
