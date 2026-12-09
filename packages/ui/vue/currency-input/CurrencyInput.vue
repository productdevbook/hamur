<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { CurrencyInput as CurrencyInputPrimitive } from '@hamur/ui-vue/currency-input'
import { currencyInputClassName } from '../../styles/currency-input.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class']; currency: string }>()
</script>

<template>
  <CurrencyInputPrimitive.Root
    data-slot="currency-input"
    :currency="props.currency"
    :class="cn(currencyInputClassName, props.class)"
  >
    <slot />
  </CurrencyInputPrimitive.Root>
</template>
