<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TokenField as TokenFieldPrimitive } from '@hamur/ui-vue/token-field'
import { tokenFieldPopupClassName } from '../../styles/token-field.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TokenFieldPrimitive.Popup
    data-slot="token-field-popup"
    :class="cn(tokenFieldPopupClassName, props.class)"
  >
    <slot />
  </TokenFieldPrimitive.Popup>
</template>
