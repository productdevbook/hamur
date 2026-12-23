import { Component } from '@angular/core'
import { AnnouncementBanner } from '@hamur/ui-angular/announcement-banner'
import type { AnnouncementBannerActions } from '@hamur/ui-angular/announcement-banner'

@Component({
  selector: 'announcement-banner-example',
  imports: [AnnouncementBanner],
  template: `
    <div class="announcement-banner-page">
      <div
        hamurAnnouncementBannerRoot
        class="announcement-banner"
        [items]="items"
        storageKey="announcement-banner-example"
        [actionsRef]="bannerActions"
      >
        <div hamurAnnouncementBannerStatus></div>
        <section hamurAnnouncementBannerRegion class="announcement-banner-region">
          <div hamurAnnouncementBannerItem class="announcement-banner-item" value="autumn-menu">
            <p class="announcement-banner-text">The autumn menu is here.</p>
            <button hamurAnnouncementBannerClose class="announcement-banner-close">
              <svg class="announcement-banner-svg" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M4 4l8 8M12 4l-8 8" />
              </svg>
            </button>
          </div>
          <div hamurAnnouncementBannerItem class="announcement-banner-item" value="sunday-pause">
            <p class="announcement-banner-text">
              Orders pause on Sunday night. <a href="#announcement-banner-hours">Opening hours</a>
            </p>
            <button hamurAnnouncementBannerClose class="announcement-banner-close">
              <svg class="announcement-banner-svg" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M4 4l8 8M12 4l-8 8" />
              </svg>
            </button>
          </div>
        </section>
      </div>
      <header class="announcement-banner-header">
        <strong>Bakery</strong>
      </header>
      <div class="announcement-banner-body">
        <p id="announcement-banner-hours" class="announcement-banner-note">
          Open every day from seven. A dismissed message stays dismissed after a reload.
        </p>
        <button
          type="button"
          class="announcement-banner-button"
          (click)="bannerActions.current?.reset()"
        >
          Show the messages again
        </button>
      </div>
    </div>
  `,
})
export default class Example {
  items = [{ value: 'autumn-menu' }, { value: 'sunday-pause', priority: 1 }]
  bannerActions: { current: AnnouncementBannerActions | null } = { current: null }
}
