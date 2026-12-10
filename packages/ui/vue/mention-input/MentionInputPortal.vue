<script setup lang="ts">
import { MentionInput as MentionInputPrimitive } from '@hamur/ui-vue/mention-input'
</script>

<template>
  <MentionInputPrimitive.Portal data-slot="mention-input-portal">
    <slot />
  </MentionInputPrimitive.Portal>
</template>
