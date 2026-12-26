<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TokenField as TokenFieldPrimitive } from '@hamur/ui-vue/token-field'
import { tokenFieldSeparatorClassName } from '../../styles/token-field.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TokenFieldPrimitive.Separator
    data-slot="token-field-separator"
    :class="cn(tokenFieldSeparatorClassName, props.class)"
  />
</template>
