<script lang="ts">
  import { PaymentCard as PaymentCardPrimitive } from '@hamur/ui-svelte/payment-card'
  import type { PaymentCardRootProps } from '@hamur/ui-svelte/payment-card'
  import { paymentCardClassName } from '../../styles/payment-card.ts'
  import { cn } from '../../styles/utils.ts'
  import type { ClassValue } from 'svelte/elements'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: PaymentCardRootProps & {
    class?: ClassValue
  } = $props()
</script>

<PaymentCardPrimitive.Root
  bind:ref
  data-slot="payment-card"
  class={cn(paymentCardClassName, className)}
  {...restProps}
/>
