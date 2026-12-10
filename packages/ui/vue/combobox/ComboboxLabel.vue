<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Combobox as ComboboxPrimitive } from '@hamur/ui-vue/combobox'
import { comboboxLabelClassName } from '../../styles/combobox.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ComboboxPrimitive.GroupLabel
    data-slot="combobox-label"
    :class="cn(comboboxLabelClassName, props.class)"
  >
    <slot />
  </ComboboxPrimitive.GroupLabel>
</template>
