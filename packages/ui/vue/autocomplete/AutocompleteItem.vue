<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Autocomplete as AutocompletePrimitive } from '@hamur/ui-vue/autocomplete'
import { autocompleteItemClassName } from '../../styles/autocomplete.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <AutocompletePrimitive.Item
    data-slot="autocomplete-item"
    :class="cn(autocompleteItemClassName, props.class)"
  >
    <slot />
  </AutocompletePrimitive.Item>
</template>
