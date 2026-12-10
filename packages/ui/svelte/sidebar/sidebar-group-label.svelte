<script lang="ts">
  import type { HTMLAttributes } from 'svelte/elements'
  import { useRender } from '@hamur/ui-svelte/use-render'
  import { sidebarGroupLabelClassName } from '../../styles/sidebar.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    render,
    children,
    ...restProps
  }: HTMLAttributes<HTMLDivElement> & {
    ref?: HTMLElement | null
    render?: useRender.RenderProp<{ slot: string; sidebar: string }>
  } = $props()

  const element = useRender({
    defaultTagName: 'div',
    get props() {
      return { ...restProps, class: cn(sidebarGroupLabelClassName, className) }
    },
    get render() {
      return render
    },
    state: { slot: 'sidebar-group-label', sidebar: 'group-label' },
    ref: (node: HTMLElement | null) => {
      ref = node
    },
  })
</script>

<element.component {...element.props} {children} />
