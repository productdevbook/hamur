<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TokenField as TokenFieldPrimitive } from '@hamur/ui-vue/token-field'
import { tokenFieldItemClassName } from '../../styles/token-field.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TokenFieldPrimitive.Item
    data-slot="token-field-item"
    :class="cn(tokenFieldItemClassName, props.class)"
  >
    <slot />
  </TokenFieldPrimitive.Item>
</template>
