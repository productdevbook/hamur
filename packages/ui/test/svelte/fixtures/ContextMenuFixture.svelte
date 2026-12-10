<script lang="ts">
  import {
    ContextMenu,
    ContextMenuCheckboxItem,
    ContextMenuContent,
    ContextMenuGroup,
    ContextMenuItem,
    ContextMenuLabel,
    ContextMenuRadioGroup,
    ContextMenuRadioItem,
    ContextMenuSeparator,
    ContextMenuShortcut,
    ContextMenuSub,
    ContextMenuSubContent,
    ContextMenuSubTrigger,
    ContextMenuTrigger,
  } from '../../../svelte/context-menu'
</script>

<ContextMenu>
  <ContextMenuTrigger class="mt-7">Right click here</ContextMenuTrigger>
  <ContextMenuContent class="mt-7">
    <ContextMenuGroup>
      <ContextMenuLabel class="mt-7">Actions</ContextMenuLabel>
      <ContextMenuItem class="mt-7">
        Back
        <ContextMenuShortcut class="mt-7">⌘[</ContextMenuShortcut>
      </ContextMenuItem>
      <ContextMenuItem variant="destructive">Delete</ContextMenuItem>
    </ContextMenuGroup>
    <ContextMenuSeparator class="mt-7" />
    <ContextMenuCheckboxItem defaultChecked class="mt-7">Show bookmarks</ContextMenuCheckboxItem>
    <ContextMenuRadioGroup defaultValue="pedro">
      <ContextMenuRadioItem value="pedro" class="mt-7">Pedro</ContextMenuRadioItem>
    </ContextMenuRadioGroup>
    <ContextMenuSub defaultOpen>
      <ContextMenuSubTrigger class="mt-7">More tools</ContextMenuSubTrigger>
      <ContextMenuSubContent>
        <ContextMenuItem>Save page</ContextMenuItem>
      </ContextMenuSubContent>
    </ContextMenuSub>
  </ContextMenuContent>
</ContextMenu>
