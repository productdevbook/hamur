<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { CurrencyInput as CurrencyInputPrimitive } from '@hamur/ui-vue/currency-input'
import { currencyInputInputClassName } from '../../styles/currency-input.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <CurrencyInputPrimitive.Input
    data-slot="currency-input-input"
    :class="cn(currencyInputInputClassName, props.class)"
  />
</template>
