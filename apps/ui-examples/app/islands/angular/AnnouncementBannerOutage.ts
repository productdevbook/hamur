import { Component, computed, signal } from '@angular/core'
import { AnnouncementBanner } from '@hamur/ui-angular/announcement-banner'
import { Sticky } from '@hamur/ui-angular/sticky'

const OUTAGE = { value: 'card-outage', priority: 1, dismissible: false }
const WORKSHOP = { value: 'workshop' }

@Component({
  selector: 'announcement-banner-outage-example',
  imports: [AnnouncementBanner, Sticky],
  template: `
    <div
      class="announcement-banner-frame"
      role="region"
      aria-label="Pinned announcement example"
      tabindex="0"
    >
      <div hamurSticky class="announcement-banner-layer">
        <div
          hamurAnnouncementBannerRoot
          class="announcement-banner"
          [items]="items()"
          storageKey="announcement-banner-outage-example"
        >
          <div hamurAnnouncementBannerStatus></div>
          <section hamurAnnouncementBannerRegion class="announcement-banner-region">
            @if (down()) {
              <div hamurAnnouncementBannerItem class="announcement-banner-item" value="card-outage">
                <p class="announcement-banner-text">Card payments are failing. Pay in cash.</p>
              </div>
            }
            <div hamurAnnouncementBannerItem class="announcement-banner-item" value="workshop">
              <p class="announcement-banner-text">A bread workshop opens in May.</p>
              <button hamurAnnouncementBannerClose class="announcement-banner-close">
                <svg class="announcement-banner-svg" viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M4 4l8 8M12 4l-8 8" />
                </svg>
              </button>
            </div>
          </section>
        </div>
      </div>
      <header hamurSticky class="announcement-banner-header announcement-banner-pinned">
        <strong>Bakery</strong>
      </header>
      <div class="announcement-banner-body">
        <p class="announcement-banner-note">
          Scroll this frame: the banner and the header stack. The outage has no Close.
        </p>
        <button type="button" class="announcement-banner-button" (click)="down.set(!down())">
          {{ down() ? 'Resolve the outage' : 'Report the outage again' }}
        </button>
        <p class="announcement-banner-note">Orders leave the bakery before seven.</p>
        <p class="announcement-banner-note">Each loaf rests overnight.</p>
        <p class="announcement-banner-note">The rye keeps for a week in a paper bag.</p>
        <p class="announcement-banner-note">Buns are best the day they are made.</p>
        <p class="announcement-banner-note">Flour comes from a mill two towns away.</p>
        <p class="announcement-banner-note">Leftover bread becomes crumbs, never waste.</p>
      </div>
    </div>
  `,
})
export default class Example {
  down = signal(true)
  items = computed(() => (this.down() ? [OUTAGE, WORKSHOP] : [WORKSHOP]))
}
