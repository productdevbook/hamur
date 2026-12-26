<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { ListDetail as ListDetailPrimitive, type ListDetailBackProps } from '@hamur/ui-svelte/list-detail'
  import { listDetailBackClassName } from '../../styles/list-detail.ts'
  import { cn } from '../../styles/utils.ts'
  import type { VariantProps } from 'class-variance-authority'
  import { buttonVariants } from '../button'

  type ButtonVariants = VariantProps<typeof buttonVariants>

  let {
    ref = $bindable(null),
    class: className,
    variant = 'outline',
    size = 'sm',
    ...restProps
  }: ListDetailBackProps & { class?: ClassValue } & ButtonVariants = $props()
</script>

<ListDetailPrimitive.Back
  bind:ref
  data-slot="list-detail-back"
  class={cn(buttonVariants({ variant, size }), listDetailBackClassName, className)}
  {...restProps}
/>
