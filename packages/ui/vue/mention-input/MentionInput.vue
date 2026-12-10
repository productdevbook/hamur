<script setup lang="ts">
import { MentionInput as MentionInputPrimitive } from '@hamur/ui-vue/mention-input'

// No shadcn item: one name per Base UI part. The app writes the popup as `MentionInputPortal` >
// `MentionInputPositioner` > `MentionInputPopup`, as the headless anatomy has it; `v-model:value`
// and every Base UI prop fall through.
</script>

<template>
  <MentionInputPrimitive.Root>
    <slot />
  </MentionInputPrimitive.Root>
</template>
