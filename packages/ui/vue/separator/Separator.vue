<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Separator as SeparatorPrimitive } from '@hamur/ui-vue/separator'
import { separatorClassName } from '../../styles/separator.ts'
import { cn } from '../../styles/utils.ts'

const props = withDefaults(
  defineProps<{ class?: HTMLAttributes['class']; orientation?: 'horizontal' | 'vertical' }>(),
  { orientation: 'horizontal' },
)
</script>

<template>
  <SeparatorPrimitive
    data-slot="separator"
    :orientation="orientation"
    :class="cn(separatorClassName, props.class)"
  />
</template>
