<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TokenField as TokenFieldPrimitive } from '@hamur/ui-vue/token-field'
import { tokenFieldGroupLabelClassName } from '../../styles/token-field.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TokenFieldPrimitive.GroupLabel
    data-slot="token-field-group-label"
    :class="cn(tokenFieldGroupLabelClassName, props.class)"
  >
    <slot />
  </TokenFieldPrimitive.GroupLabel>
</template>
