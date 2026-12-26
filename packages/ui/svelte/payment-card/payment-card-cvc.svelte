<script lang="ts">
  import { PaymentCard as PaymentCardPrimitive } from '@hamur/ui-svelte/payment-card'
  import type { PaymentCardCvcProps } from '@hamur/ui-svelte/payment-card'
  import { paymentCardCvcClassName } from '../../styles/payment-card.ts'
  import { cn } from '../../styles/utils.ts'
  import type { ClassValue } from 'svelte/elements'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: PaymentCardCvcProps & {
    ref?: HTMLInputElement | null
    class?: ClassValue
  } = $props()
</script>

<PaymentCardPrimitive.Cvc
  bind:ref
  data-slot="payment-card-cvc"
  class={cn(paymentCardCvcClassName, className)}
  {...restProps}
/>
