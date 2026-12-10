<script lang="ts">
  import type { HTMLButtonAttributes } from 'svelte/elements'
  import { useRender } from '@hamur/ui-svelte/use-render'
  import { sidebarGroupActionClassName } from '../../styles/sidebar.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    render,
    children,
    ...restProps
  }: HTMLButtonAttributes & {
    ref?: HTMLElement | null
    render?: useRender.RenderProp<{ slot: string; sidebar: string }>
  } = $props()

  const element = useRender({
    defaultTagName: 'button',
    get props() {
      return { ...restProps, class: cn(sidebarGroupActionClassName, className) }
    },
    get render() {
      return render
    },
    state: { slot: 'sidebar-group-action', sidebar: 'group-action' },
    ref: (node: HTMLElement | null) => {
      ref = node
    },
  })
</script>

<element.component {...element.props} {children} />
