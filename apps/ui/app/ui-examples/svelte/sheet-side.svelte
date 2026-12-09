<script lang="ts">
  import { Button } from '#lib/components/ui/button/index.js'
  import {
    Sheet,
    SheetClose,
    SheetContent,
    SheetDescription,
    SheetFooter,
    SheetHeader,
    SheetTitle,
    SheetTrigger,
  } from '#lib/components/ui/sheet/index.js'

  const sides = ['top', 'right', 'bottom', 'left'] as const
</script>

<div class="flex flex-wrap gap-2">
  {#each sides as side (side)}
    <Sheet>
      <SheetTrigger>
        {#snippet render(props)}
          <Button {...props} variant="outline" class="capitalize" />
        {/snippet}
        {side}
      </SheetTrigger>
      <SheetContent {side}>
        <SheetHeader>
          <SheetTitle>Edit profile</SheetTitle>
          <SheetDescription>Make changes to your profile here. Click save when you're done.</SheetDescription>
        </SheetHeader>
        <SheetFooter>
          <Button type="submit">Save changes</Button>
          <SheetClose>
            {#snippet render(props)}
              <Button {...props} variant="outline" />
            {/snippet}
            Cancel
          </SheetClose>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  {/each}
</div>
