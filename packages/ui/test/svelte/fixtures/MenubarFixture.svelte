<script lang="ts">
  import {
    Menubar,
    MenubarCheckboxItem,
    MenubarContent,
    MenubarGroup,
    MenubarItem,
    MenubarLabel,
    MenubarMenu,
    MenubarRadioGroup,
    MenubarRadioItem,
    MenubarSeparator,
    MenubarShortcut,
    MenubarSub,
    MenubarSubContent,
    MenubarSubTrigger,
    MenubarTrigger,
  } from '../../../svelte/menubar'
</script>

<Menubar class="mt-7">
  <MenubarMenu>
    <MenubarTrigger class="mt-7">File</MenubarTrigger>
    <MenubarContent class="mt-7">
      <MenubarGroup>
        <MenubarLabel class="mt-7">Recent</MenubarLabel>
        <MenubarItem class="mt-7">
          New Tab <MenubarShortcut class="mt-7">⌘T</MenubarShortcut>
        </MenubarItem>
        <MenubarItem variant="destructive">Close</MenubarItem>
      </MenubarGroup>
      <MenubarSeparator class="mt-7" />
      <MenubarCheckboxItem defaultChecked class="mt-7">Always show bookmarks</MenubarCheckboxItem>
      <MenubarRadioGroup defaultValue="andy">
        <MenubarRadioItem value="andy" class="mt-7">Andy</MenubarRadioItem>
      </MenubarRadioGroup>
      <MenubarSub defaultOpen>
        <MenubarSubTrigger class="mt-7">Share</MenubarSubTrigger>
        <MenubarSubContent class="mt-7">
          <MenubarItem>Email link</MenubarItem>
        </MenubarSubContent>
      </MenubarSub>
    </MenubarContent>
  </MenubarMenu>
  <MenubarMenu>
    <MenubarTrigger>Edit</MenubarTrigger>
    <MenubarContent>
      <MenubarItem>Undo</MenubarItem>
    </MenubarContent>
  </MenubarMenu>
</Menubar>
