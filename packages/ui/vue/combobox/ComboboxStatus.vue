<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Combobox as ComboboxPrimitive } from '@hamur/ui-vue/combobox'
import { comboboxStatusClassName } from '../../styles/combobox.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ComboboxPrimitive.Status
    data-slot="combobox-status"
    :class="cn(comboboxStatusClassName, props.class)"
  >
    <slot />
  </ComboboxPrimitive.Status>
</template>
