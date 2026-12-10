<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Autocomplete as AutocompletePrimitive } from '@hamur/ui-vue/autocomplete'
import { commandEmptyClassName } from '../../styles/command.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <AutocompletePrimitive.Empty
    data-slot="command-empty"
    :class="cn(commandEmptyClassName, props.class)"
  >
    <slot />
  </AutocompletePrimitive.Empty>
</template>
