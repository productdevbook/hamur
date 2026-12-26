<script setup lang="ts">
import { PaymentCard as PaymentCardPrimitive } from '@hamur/ui-vue/payment-card'
import { paymentCardCvcClassName } from '../../styles/payment-card.ts'
import { cn } from '../../styles/utils.ts'
import type { HTMLAttributes } from 'vue'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <PaymentCardPrimitive.Cvc
    data-slot="payment-card-cvc"
    :class="cn(paymentCardCvcClassName, props.class)"
  />
</template>
