import { Avatar, AvatarFallback, AvatarImage } from '@hamur/ui/solid/avatar'
import { Button } from '@hamur/ui/solid/button'
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@hamur/ui/solid/hover-card'

export default function HoverCardDemo() {
  return (
    <HoverCard>
      <HoverCardTrigger render={(props) => <Button variant="link" {...props} />}>
        @nextjs
      </HoverCardTrigger>
      <HoverCardContent class="w-80">
        <div class="flex justify-between gap-4">
          <Avatar>
            <AvatarImage src="https://github.com/vercel.png" />
            <AvatarFallback>VC</AvatarFallback>
          </Avatar>
          <div class="flex flex-col gap-1">
            <h4 class="text-sm font-semibold">@nextjs</h4>
            <p class="text-sm">The React Framework – created and maintained by @vercel.</p>
            <div class="text-xs text-muted-foreground">Joined December 2021</div>
          </div>
        </div>
      </HoverCardContent>
    </HoverCard>
  )
}
