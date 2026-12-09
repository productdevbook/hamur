<script setup lang="ts">
import { h, useSlots } from 'vue'
import { MentionInput as MentionInputPrimitive } from '@hamur/ui-vue/mention-input'

// `MentionInput.Collection` renders no element, so it has no `data-slot`. Its default slot goes
// to the Base UI part as it is, which calls it with each item and its index.
const slots = useSlots()

const element = () => h(MentionInputPrimitive.Collection, null, slots)
</script>

<template>
  <component :is="element()" />
</template>
