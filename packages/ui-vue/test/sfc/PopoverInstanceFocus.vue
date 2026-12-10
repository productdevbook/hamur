<script setup lang="ts">
import { useTemplateRef } from 'vue'
import { Popover } from '@hamur/ui-vue/popover'
import FocusTarget from './FocusTarget.vue'

const target = useTemplateRef('target')
</script>

<template>
  <Popover.Root>
    <Popover.Trigger data-testid="trigger">Open</Popover.Trigger>
    <Popover.Portal>
      <Popover.Positioner>
        <Popover.Popup :initial-focus="() => target">
          <button>First</button>
          <FocusTarget ref="target" />
        </Popover.Popup>
      </Popover.Positioner>
    </Popover.Portal>
  </Popover.Root>
</template>
