<script setup lang="ts">
import {
  PaymentCard,
  PaymentCardBrand,
  PaymentCardCvc,
  PaymentCardExpiry,
  PaymentCardNumber,
} from '@hamur/ui/vue/payment-card'
</script>

<template>
  <PaymentCard class="max-w-72">
    <label class="col-span-full grid gap-2">
      <span class="flex items-center">Card number<PaymentCardBrand /></span>
      <PaymentCardNumber default-value="4242" />
    </label>
    <label class="grid gap-2">Expiry date<PaymentCardExpiry /></label>
    <label class="grid gap-2">Security code<PaymentCardCvc /></label>
  </PaymentCard>
</template>
