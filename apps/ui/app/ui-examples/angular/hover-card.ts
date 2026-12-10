import { Component } from '@angular/core'
import { PreviewCardPortal } from '@hamur/ui-angular/preview-card'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar/avatar'
import { Button } from '@/components/ui/button/button'
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from '@/components/ui/hover-card/hover-card'

@Component({
  selector: 'ui-hover-card-demo',
  imports: [
    Avatar,
    AvatarFallback,
    AvatarImage,
    Button,
    HoverCard,
    HoverCardContent,
    HoverCardTrigger,
    PreviewCardPortal,
  ],
  template: `
    <ng-container uiHoverCard>
      <a uiHoverCardTrigger uiButton variant="link" [nativeButton]="false">&#64;nextjs</a>
      <ng-template hamurPreviewCardPortal>
        <div uiHoverCardContent class="w-80">
          <div class="flex justify-between gap-4">
            <span uiAvatar>
              <img uiAvatarImage src="https://github.com/vercel.png" />
              <span uiAvatarFallback>VC</span>
            </span>
            <div class="flex flex-col gap-1">
              <h4 class="text-sm font-semibold">&#64;nextjs</h4>
              <p class="text-sm">The React Framework – created and maintained by &#64;vercel.</p>
              <div class="text-xs text-muted-foreground">Joined December 2021</div>
            </div>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export class Example {}
