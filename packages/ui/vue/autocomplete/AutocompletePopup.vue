<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Autocomplete as AutocompletePrimitive } from '@hamur/ui-vue/autocomplete'
import { autocompletePopupClassName } from '../../styles/autocomplete.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <AutocompletePrimitive.Popup
    data-slot="autocomplete-popup"
    :class="cn(autocompletePopupClassName, props.class)"
  >
    <slot />
  </AutocompletePrimitive.Popup>
</template>
