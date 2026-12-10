import { Component } from '@angular/core'
import { AvatarFallback, AvatarImage, AvatarRoot } from '@hamur/ui-angular/avatar'

@Component({
  selector: 'avatar-example',
  imports: [AvatarRoot, AvatarImage, AvatarFallback],
  template: `
    <div class="stack">
      <div class="row">
        <span hamurAvatarRoot class="profile">
          <img hamurAvatarImage class="profile-image" [src]="photo" alt="Ada Lovelace" />
          <span hamurAvatarFallback class="profile-fallback">AL</span>
        </span>
        <span hamurAvatarRoot class="profile">
          <img hamurAvatarImage class="profile-image" [src]="missing" alt="Grace Hopper" />
          <span hamurAvatarFallback class="profile-fallback">GH</span>
        </span>
        <span hamurAvatarRoot class="profile">
          <span hamurAvatarFallback class="profile-fallback" [delay]="600">KJ</span>
        </span>
      </div>
      <p class="muted">
        The first image loads, the second fails and shows initials, the third has no image and shows
        its initials after 600 ms.
      </p>
    </div>
  `,
})
export default class Example {
  // Inline images keep the example off the network; use your own URLs in an app.
  photo =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 40'%3E%3Crect width='40' height='40' fill='%232457d6'/%3E%3Ccircle cx='20' cy='16' r='7' fill='white'/%3E%3Cpath d='M6 40a14 14 0 0 1 28 0' fill='white'/%3E%3C/svg%3E"
  missing = 'data:text/plain,not-an-image'
}
