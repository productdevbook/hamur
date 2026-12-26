<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Combobox as ComboboxPrimitive } from '@hamur/ui-vue/combobox'
import { comboboxTriggerLabelClassName } from '../../styles/combobox.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ComboboxPrimitive.Label
    data-slot="combobox-trigger-label"
    :class="cn(comboboxTriggerLabelClassName, props.class)"
  >
    <slot />
  </ComboboxPrimitive.Label>
</template>
