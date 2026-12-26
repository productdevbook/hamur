<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Combobox as ComboboxPrimitive } from '@hamur/ui-vue/combobox'
import { comboboxRowClassName } from '../../styles/combobox.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ComboboxPrimitive.Row data-slot="combobox-row" :class="cn(comboboxRowClassName, props.class)"
  >
    <slot />
  </ComboboxPrimitive.Row>
</template>
