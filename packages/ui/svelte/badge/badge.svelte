<script lang="ts" module>
  import type { VariantProps } from 'class-variance-authority'
  import { badgeVariants } from '../../styles/badge.ts'

  export { badgeVariants }
</script>

<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import { useRender } from '@hamur/ui-svelte/use-render'
  import { cn } from '../../styles/utils.ts'

  type Variant = VariantProps<typeof badgeVariants>['variant']

  let {
    ref = $bindable(null),
    class: className,
    variant = 'default',
    render,
    children,
    ...restProps
  }: HTMLAttributes<HTMLSpanElement> & {
    ref?: HTMLElement | null
    variant?: Variant
    render?: useRender.RenderProp<{ slot: string; variant: Variant }>
  } = $props()

  const element = useRender({
    defaultTagName: 'span',
    get props() {
      return { ...restProps, class: cn(badgeVariants({ variant }), className) }
    },
    get render() {
      return render
    },
    get state() {
      return { slot: 'badge', variant }
    },
    ref: (node: HTMLElement | null) => {
      ref = node
    },
  })
</script>

<element.component {...element.props} {children} />
