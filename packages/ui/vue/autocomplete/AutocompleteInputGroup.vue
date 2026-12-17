<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Autocomplete as AutocompletePrimitive } from '@hamur/ui-vue/autocomplete'
import { autocompleteInputGroupClassName } from '../../styles/autocomplete.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <AutocompletePrimitive.InputGroup
    data-slot="autocomplete-input-group"
    :class="cn(autocompleteInputGroupClassName, props.class)"
  >
    <slot />
  </AutocompletePrimitive.InputGroup>
</template>
