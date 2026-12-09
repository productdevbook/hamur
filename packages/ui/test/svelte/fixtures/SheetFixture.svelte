<script lang="ts">
  import {
    Sheet,
    SheetClose,
    SheetContent,
    SheetDescription,
    SheetFooter,
    SheetHeader,
    SheetTitle,
    SheetTrigger,
  } from '../../../svelte/sheet'

  let {
    side,
    showCloseButton,
    open,
  }: { side?: 'top' | 'right' | 'bottom' | 'left'; showCloseButton?: boolean; open?: boolean } =
    $props()
</script>

<Sheet defaultOpen={open}>
  <SheetTrigger>Open</SheetTrigger>
  <SheetContent {side} {showCloseButton} class="mt-7">
    <SheetHeader class="mt-7">
      <SheetTitle class="mt-7">Edit profile</SheetTitle>
      <SheetDescription class="mt-7">Make changes to your profile.</SheetDescription>
    </SheetHeader>
    <SheetFooter class="mt-7">
      <SheetClose>Done</SheetClose>
    </SheetFooter>
  </SheetContent>
</Sheet>
