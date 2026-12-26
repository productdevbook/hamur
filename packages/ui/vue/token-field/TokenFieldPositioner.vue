<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TokenField as TokenFieldPrimitive } from '@hamur/ui-vue/token-field'
import { tokenFieldPositionerClassName } from '../../styles/token-field.ts'
import { cn } from '../../styles/utils.ts'

const props = withDefaults(
  defineProps<{ class?: HTMLAttributes['class']; sideOffset?: number }>(),
  {
    sideOffset: 4,
  },
)
</script>

<template>
  <TokenFieldPrimitive.Positioner
    data-slot="token-field-positioner"
    :side-offset="sideOffset"
    :class="cn(tokenFieldPositionerClassName, props.class)"
  >
    <slot />
  </TokenFieldPrimitive.Positioner>
</template>
