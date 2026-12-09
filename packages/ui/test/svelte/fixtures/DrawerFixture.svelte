<script lang="ts">
  import type { ComponentProps } from 'svelte'
  import {
    Drawer,
    DrawerClose,
    DrawerContent,
    DrawerDescription,
    DrawerFooter,
    DrawerHeader,
    DrawerTitle,
    DrawerTrigger,
  } from '../../../svelte/drawer'

  let props: Omit<ComponentProps<typeof Drawer>, 'children'> = $props()
</script>

<Drawer {...props}>
  <DrawerTrigger>Open</DrawerTrigger>
  <DrawerContent class="mt-7">
    <DrawerHeader>
      <DrawerTitle>Move goal</DrawerTitle>
      <DrawerDescription>Set your daily activity goal.</DrawerDescription>
    </DrawerHeader>
    <DrawerFooter>
      <DrawerClose>Cancel</DrawerClose>
    </DrawerFooter>
  </DrawerContent>
</Drawer>
