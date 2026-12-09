<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Autocomplete as AutocompletePrimitive } from '@hamur/ui-vue/autocomplete'
import { commandSeparatorClassName } from '../../styles/command.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <AutocompletePrimitive.Separator
    data-slot="command-separator"
    :class="cn(commandSeparatorClassName, props.class)"
  >
    <slot />
  </AutocompletePrimitive.Separator>
</template>
