<script lang="ts">
  import type { HTMLButtonAttributes } from 'svelte/elements'
  import { useRender } from '@hamur/ui-svelte/use-render'
  import {
    sidebarMenuActionClassName,
    sidebarMenuActionHoverClassName,
  } from '../../styles/sidebar.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    render,
    showOnHover = false,
    children,
    ...restProps
  }: HTMLButtonAttributes & {
    ref?: HTMLElement | null
    render?: useRender.RenderProp<{ slot: string; sidebar: string }>
    showOnHover?: boolean
  } = $props()

  const element = useRender({
    defaultTagName: 'button',
    get props() {
      return {
        ...restProps,
        class: cn(
          sidebarMenuActionClassName,
          showOnHover && sidebarMenuActionHoverClassName,
          className,
        ),
      }
    },
    get render() {
      return render
    },
    state: { slot: 'sidebar-menu-action', sidebar: 'menu-action' },
    ref: (node: HTMLElement | null) => {
      ref = node
    },
  })
</script>

<element.component {...element.props} {children} />
