<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import { useRender } from '@hamur/ui-svelte/use-render'
  import { buttonGroupTextClassName } from '../../styles/button-group.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    render,
    children,
    ...restProps
  }: HTMLAttributes<HTMLDivElement> & {
    ref?: HTMLElement | null
    render?: useRender.RenderProp<{ slot: string }>
  } = $props()

  const element = useRender({
    defaultTagName: 'div',
    get props() {
      return { ...restProps, class: cn(buttonGroupTextClassName, className) }
    },
    get render() {
      return render
    },
    state: { slot: 'button-group-text' },
    ref: (node: HTMLElement | null) => {
      ref = node
    },
  })
</script>

<element.component {...element.props} {children} />
