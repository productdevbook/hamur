<script setup lang="ts">
import { PaymentCard as PaymentCardPrimitive } from '@hamur/ui-vue/payment-card'
import { paymentCardClassName } from '../../styles/payment-card.ts'
import { cn } from '../../styles/utils.ts'
import type { HTMLAttributes } from 'vue'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <PaymentCardPrimitive.Root
    data-slot="payment-card"
    :class="cn(paymentCardClassName, props.class)"
  >
    <slot />
  </PaymentCardPrimitive.Root>
</template>
