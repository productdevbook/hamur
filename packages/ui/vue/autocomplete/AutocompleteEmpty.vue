<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Autocomplete as AutocompletePrimitive } from '@hamur/ui-vue/autocomplete'
import { autocompleteEmptyClassName } from '../../styles/autocomplete.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <AutocompletePrimitive.Empty
    data-slot="autocomplete-empty"
    :class="cn(autocompleteEmptyClassName, props.class)"
  >
    <slot />
  </AutocompletePrimitive.Empty>
</template>
