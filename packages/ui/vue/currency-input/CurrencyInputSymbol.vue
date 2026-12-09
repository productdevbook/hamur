<script setup lang="ts">
import type { HTMLAttributes, Slot } from 'vue'
import { h, useSlots } from 'vue'
import { CurrencyInput as CurrencyInputPrimitive } from '@hamur/ui-vue/currency-input'
import { currencyInputSymbolClassName } from '../../styles/currency-input.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()

const slots = useSlots() as { default?: Slot }

const element = () =>
  h(
    CurrencyInputPrimitive.Symbol,
    { 'data-slot': 'currency-input-symbol', class: cn(currencyInputSymbolClassName, props.class) },
    slots.default ? { default: slots.default } : undefined,
  )
</script>

<template>
  <component :is="element()" />
</template>
