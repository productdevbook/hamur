<script setup lang="ts">
import { PaymentCard as PaymentCardPrimitive } from '@hamur/ui-vue/payment-card'
import { paymentCardBrandClassName } from '../../styles/payment-card.ts'
import { cn } from '../../styles/utils.ts'
import { h, useSlots } from 'vue'
import type { HTMLAttributes } from 'vue'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()

const slots = useSlots()
const element = () =>
  h(
    PaymentCardPrimitive.Brand,
    { 'data-slot': 'payment-card-brand', class: cn(paymentCardBrandClassName, props.class) },
    slots.default ? slots : undefined,
  )
</script>

<template>
  <component :is="element()" />
</template>
