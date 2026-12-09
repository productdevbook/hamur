<script lang="ts">
  import {
    DropdownMenu,
    DropdownMenuCheckboxItem,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuSeparator,
    DropdownMenuShortcut,
    DropdownMenuSub,
    DropdownMenuSubContent,
    DropdownMenuSubTrigger,
    DropdownMenuTrigger,
  } from '../../../svelte/dropdown-menu'

  let { open }: { open?: boolean } = $props()
</script>

<DropdownMenu defaultOpen={open}>
  <DropdownMenuTrigger>Open</DropdownMenuTrigger>
  <DropdownMenuContent class="mt-7">
    <DropdownMenuGroup>
      <DropdownMenuLabel inset class="mt-7">Account</DropdownMenuLabel>
      <DropdownMenuItem class="mt-7">
        Profile
        <DropdownMenuShortcut class="mt-7">⌘P</DropdownMenuShortcut>
      </DropdownMenuItem>
      <DropdownMenuItem variant="destructive">Delete</DropdownMenuItem>
      <DropdownMenuItem disabled>Billing</DropdownMenuItem>
    </DropdownMenuGroup>
    <DropdownMenuSeparator class="mt-7" />
    <DropdownMenuCheckboxItem defaultChecked class="mt-7">Status bar</DropdownMenuCheckboxItem>
    <DropdownMenuRadioGroup defaultValue="top">
      <DropdownMenuRadioItem value="top" class="mt-7">Top</DropdownMenuRadioItem>
      <DropdownMenuRadioItem value="bottom">Bottom</DropdownMenuRadioItem>
    </DropdownMenuRadioGroup>
    <DropdownMenuSub>
      <DropdownMenuSubTrigger class="mt-7">More</DropdownMenuSubTrigger>
      <DropdownMenuSubContent class="mt-7">
        <DropdownMenuItem>Share</DropdownMenuItem>
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  </DropdownMenuContent>
</DropdownMenu>
