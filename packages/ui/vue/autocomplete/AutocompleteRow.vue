<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Autocomplete as AutocompletePrimitive } from '@hamur/ui-vue/autocomplete'
import { autocompleteRowClassName } from '../../styles/autocomplete.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <AutocompletePrimitive.Row
    data-slot="autocomplete-row"
    :class="cn(autocompleteRowClassName, props.class)"
  >
    <slot />
  </AutocompletePrimitive.Row>
</template>
