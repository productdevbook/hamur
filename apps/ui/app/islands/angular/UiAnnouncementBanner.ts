import { Component } from '@angular/core'
import {
  AnnouncementBanner,
  AnnouncementBannerRegion,
  AnnouncementBannerItem,
  AnnouncementBannerClose,
  AnnouncementBannerStatus,
} from '@hamur/ui/angular/announcement-banner/announcement-banner'

@Component({
  selector: 'ui-announcement-banner-demo',
  imports: [
    AnnouncementBanner,
    AnnouncementBannerRegion,
    AnnouncementBannerItem,
    AnnouncementBannerClose,
    AnnouncementBannerStatus,
  ],
  template: `
    <div
      uiAnnouncementBanner
      class="max-w-md"
      [storageKey]="null"
      [items]="[{ value: 'hours' }, { value: 'sale' }]"
    >
      <section uiAnnouncementBannerRegion>
        <div uiAnnouncementBannerItem value="hours">
          <span>Our studio now opens at 9 am on Saturdays.</span>
          <button uiAnnouncementBannerClose aria-label="Dismiss">×</button>
        </div>
        <div uiAnnouncementBannerItem value="sale">
          <span>Workshop bookings open on Monday.</span>
          <button uiAnnouncementBannerClose aria-label="Dismiss">×</button>
        </div>
      </section>
      <div uiAnnouncementBannerStatus></div>
    </div>
  `,
})
export default class Example {}
