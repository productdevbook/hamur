<script setup lang="ts">
import { PaymentCard as PaymentCardPrimitive } from '@hamur/ui-vue/payment-card'
import { paymentCardNumberClassName } from '../../styles/payment-card.ts'
import { cn } from '../../styles/utils.ts'
import type { HTMLAttributes } from 'vue'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <PaymentCardPrimitive.Number
    data-slot="payment-card-number"
    :class="cn(paymentCardNumberClassName, props.class)"
  />
</template>
