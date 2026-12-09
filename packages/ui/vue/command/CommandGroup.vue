<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Autocomplete as AutocompletePrimitive } from '@hamur/ui-vue/autocomplete'
import { commandGroupClassName, commandGroupHeadingClassName } from '../../styles/command.ts'
import { cn } from '../../styles/utils.ts'

// cmdk's `heading` is a Base UI group label; `items` falls through to the Base UI group.
const props = defineProps<{ class?: HTMLAttributes['class']; heading?: string }>()
</script>

<template>
  <AutocompletePrimitive.Group
    data-slot="command-group"
    :class="cn(commandGroupClassName, props.class)"
  >
    <AutocompletePrimitive.GroupLabel
      v-if="props.heading != null"
      data-slot="command-group-heading"
      :class="commandGroupHeadingClassName"
    >
      {{ props.heading }}
    </AutocompletePrimitive.GroupLabel>
    <slot />
  </AutocompletePrimitive.Group>
</template>
