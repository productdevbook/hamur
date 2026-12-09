<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import type { VariantProps } from 'class-variance-authority'
  import { useRender } from '@hamur/ui-svelte/use-render'
  import { itemVariants } from '../../styles/item.ts'
  import { cn } from '../../styles/utils.ts'

  type Variants = VariantProps<typeof itemVariants>

  let {
    ref = $bindable(null),
    class: className,
    variant = 'default',
    size = 'default',
    render,
    children,
    ...restProps
  }: HTMLAttributes<HTMLDivElement> & {
    ref?: HTMLElement | null
    variant?: Variants['variant']
    size?: Variants['size']
    render?: useRender.RenderProp<{
      slot: string
      variant: Variants['variant']
      size: Variants['size']
    }>
  } = $props()

  const element = useRender({
    defaultTagName: 'div',
    get props() {
      return { ...restProps, class: cn(itemVariants({ variant, size, className })) }
    },
    get render() {
      return render
    },
    get state() {
      return { slot: 'item', variant, size }
    },
    ref: (node: HTMLElement | null) => {
      ref = node
    },
  })
</script>

<element.component {...element.props} {children} />
