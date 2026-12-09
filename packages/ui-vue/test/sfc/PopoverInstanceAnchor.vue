<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { Popover } from '@hamur/ui-vue/popover'
import AnchorBox from './AnchorBox.vue'

// A template ref on a component holds its instance, not its element.
const box = useTemplateRef('box')
</script>

<template>
  <AnchorBox ref="box">anchor</AnchorBox>
  <Popover.Root default-open>
    <Popover.Trigger>Open</Popover.Trigger>
    <Popover.Portal>
      <Popover.Positioner data-testid="positioner" :anchor="box">
        <Popover.Popup>Content</Popover.Popup>
      </Popover.Positioner>
    </Popover.Portal>
  </Popover.Root>
</template>
