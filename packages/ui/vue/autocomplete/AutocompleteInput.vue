<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Autocomplete as AutocompletePrimitive } from '@hamur/ui-vue/autocomplete'
import { autocompleteInputClassName } from '../../styles/autocomplete.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <AutocompletePrimitive.Input
    data-slot="autocomplete-input"
    :class="cn(autocompleteInputClassName, props.class)"
  />
</template>
