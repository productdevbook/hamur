<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TokenField as TokenFieldPrimitive } from '@hamur/ui-vue/token-field'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TokenFieldPrimitive.Group data-slot="token-field-group" :class="cn(props.class)">
    <slot />
  </TokenFieldPrimitive.Group>
</template>
