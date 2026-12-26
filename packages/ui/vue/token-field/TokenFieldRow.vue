<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TokenField as TokenFieldPrimitive } from '@hamur/ui-vue/token-field'
import { tokenFieldRowClassName } from '../../styles/token-field.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TokenFieldPrimitive.Row
    data-slot="token-field-row"
    :class="cn(tokenFieldRowClassName, props.class)"
  >
    <slot />
  </TokenFieldPrimitive.Row>
</template>
