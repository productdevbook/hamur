<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { FocusTrap as FocusTrapPrimitive } from '@hamur/ui-vue/focus-trap'
import { focusTrapClassName } from '../../styles/focus-trap.ts'
import { cn } from '../../styles/utils.ts'

// No shadcn item: Base UI's component ID as slug (docs/design/log/focus-trap.md, decision 54).
// `v-model:active`, `@active-change` and every Base UI prop fall through.
const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <FocusTrapPrimitive data-slot="focus-trap" :class="cn(focusTrapClassName, props.class)">
    <slot />
  </FocusTrapPrimitive>
</template>
