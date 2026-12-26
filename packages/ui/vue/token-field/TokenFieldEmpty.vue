<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TokenField as TokenFieldPrimitive } from '@hamur/ui-vue/token-field'
import { tokenFieldEmptyClassName } from '../../styles/token-field.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TokenFieldPrimitive.Empty
    data-slot="token-field-empty"
    :class="cn(tokenFieldEmptyClassName, props.class)"
  >
    <slot />
  </TokenFieldPrimitive.Empty>
</template>
