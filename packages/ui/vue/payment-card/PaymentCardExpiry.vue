<script setup lang="ts">
import { PaymentCard as PaymentCardPrimitive } from '@hamur/ui-vue/payment-card'
import { paymentCardExpiryClassName } from '../../styles/payment-card.ts'
import { cn } from '../../styles/utils.ts'
import type { HTMLAttributes } from 'vue'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <PaymentCardPrimitive.Expiry
    data-slot="payment-card-expiry"
    :class="cn(paymentCardExpiryClassName, props.class)"
  />
</template>
