import { Component } from '@angular/core'
import { Avatar, AvatarFallback, AvatarGroup, AvatarImage } from '@hamur/ui/angular/avatar/avatar'

@Component({
  selector: 'ui-avatar-demo',
  imports: [Avatar, AvatarFallback, AvatarGroup, AvatarImage],
  template: `
    <div class="flex flex-row flex-wrap items-center gap-12">
      <span uiAvatar>
        <img uiAvatarImage src="https://github.com/shadcn.png" alt="&#64;shadcn" />
        <span uiAvatarFallback>CN</span>
      </span>
      <span uiAvatar class="rounded-lg">
        <img uiAvatarImage src="https://github.com/evilrabbit.png" alt="&#64;evilrabbit" />
        <span uiAvatarFallback>ER</span>
      </span>
      <div uiAvatarGroup>
        <span uiAvatar>
          <img uiAvatarImage src="https://github.com/shadcn.png" alt="&#64;shadcn" />
          <span uiAvatarFallback>CN</span>
        </span>
        <span uiAvatar>
          <img uiAvatarImage src="https://github.com/maxleiter.png" alt="&#64;maxleiter" />
          <span uiAvatarFallback>LR</span>
        </span>
        <span uiAvatar>
          <img uiAvatarImage src="https://github.com/evilrabbit.png" alt="&#64;evilrabbit" />
          <span uiAvatarFallback>ER</span>
        </span>
      </div>
    </div>
  `,
})
export default class Example {}
