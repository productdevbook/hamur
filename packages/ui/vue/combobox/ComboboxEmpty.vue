<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Combobox as ComboboxPrimitive } from '@hamur/ui-vue/combobox'
import { comboboxEmptyClassName } from '../../styles/combobox.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <ComboboxPrimitive.Empty
    data-slot="combobox-empty"
    :class="cn(comboboxEmptyClassName, props.class)"
  >
    <slot />
  </ComboboxPrimitive.Empty>
</template>
