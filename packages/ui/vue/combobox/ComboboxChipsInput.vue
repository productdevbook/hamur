<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Combobox as ComboboxPrimitive } from '@hamur/ui-vue/combobox'
import { comboboxChipInputClassName } from '../../styles/combobox.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ComboboxPrimitive.Input
    data-slot="combobox-chip-input"
    :class="cn(comboboxChipInputClassName, props.class)"
  />
</template>
