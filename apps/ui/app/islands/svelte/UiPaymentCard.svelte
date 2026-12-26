<script lang="ts">
  import {
    PaymentCard,
    PaymentCardBrand,
    PaymentCardCvc,
    PaymentCardExpiry,
    PaymentCardNumber,
  } from '@hamur/ui/svelte/payment-card/index.js'
</script>

<PaymentCard class="max-w-72">
  <label class="col-span-full grid gap-2">
    <span class="flex items-center">Card number<PaymentCardBrand /></span>
    <PaymentCardNumber defaultValue="4242" />
  </label>
  <label class="grid gap-2">Expiry date<PaymentCardExpiry /></label>
  <label class="grid gap-2">Security code<PaymentCardCvc /></label>
</PaymentCard>
