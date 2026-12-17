<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Autocomplete as AutocompletePrimitive } from '@hamur/ui-vue/autocomplete'
import { autocompleteGroupLabelClassName } from '../../styles/autocomplete.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <AutocompletePrimitive.GroupLabel
    data-slot="autocomplete-group-label"
    :class="cn(autocompleteGroupLabelClassName, props.class)"
  >
    <slot />
  </AutocompletePrimitive.GroupLabel>
</template>
