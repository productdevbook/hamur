<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { Popover } from '@hamur/ui-vue/popover'
import AnchorBox from './AnchorBox.vue'

const box = useTemplateRef('box')
</script>

<template>
  <AnchorBox ref="box" />
  <Popover.Root default-open>
    <Popover.Trigger>Open</Popover.Trigger>
    <Popover.Portal :container="box">
      <Popover.Positioner>
        <Popover.Popup data-testid="popup">Content</Popover.Popup>
      </Popover.Positioner>
    </Popover.Portal>
  </Popover.Root>
</template>
