<script setup lang="ts">
import { PaymentCard as PaymentCardPrimitive } from '@hamur/ui-vue/payment-card'
import { paymentCardBrandClassName } from '../../styles/payment-card.ts'
import { cn } from '../../styles/utils.ts'
import type { HTMLAttributes } from 'vue'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <PaymentCardPrimitive.Brand
    data-slot="payment-card-brand"
    :class="cn(paymentCardBrandClassName, props.class)"
  />
</template>
