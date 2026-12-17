<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Autocomplete as AutocompletePrimitive } from '@hamur/ui-vue/autocomplete'
import { autocompleteStatusClassName } from '../../styles/autocomplete.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <AutocompletePrimitive.Status
    data-slot="autocomplete-status"
    :class="cn(autocompleteStatusClassName, props.class)"
  >
    <slot />
  </AutocompletePrimitive.Status>
</template>
