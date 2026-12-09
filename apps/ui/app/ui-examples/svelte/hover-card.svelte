<script lang="ts">
  import { Avatar, AvatarFallback, AvatarImage } from '#lib/components/ui/avatar/index.js'
  import { Button } from '#lib/components/ui/button/index.js'
  import {
    HoverCard,
    HoverCardContent,
    HoverCardTrigger,
  } from '#lib/components/ui/hover-card/index.js'
</script>

<HoverCard>
  <HoverCardTrigger>
    {#snippet render(props)}
      <Button {...props} variant="link" />
    {/snippet}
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
