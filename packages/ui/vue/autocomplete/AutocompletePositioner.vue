<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Autocomplete as AutocompletePrimitive } from '@hamur/ui-vue/autocomplete'
import { autocompletePositionerClassName } from '../../styles/autocomplete.ts'
import { cn } from '../../styles/utils.ts'

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    sideOffset?: number
    align?: 'start' | 'center' | 'end'
  }>(),
  { sideOffset: 6, align: 'start' },
)
</script>

<template>
  <AutocompletePrimitive.Positioner
    data-slot="autocomplete-positioner"
    :side-offset="sideOffset"
    :align="align"
    :class="cn(autocompletePositionerClassName, props.class)"
  >
    <slot />
  </AutocompletePrimitive.Positioner>
</template>
