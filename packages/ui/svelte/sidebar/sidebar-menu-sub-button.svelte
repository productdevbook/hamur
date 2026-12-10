<script lang="ts">
  import type { HTMLAnchorAttributes } from 'svelte/elements'
  import { useRender } from '@hamur/ui-svelte/use-render'
  import { sidebarMenuSubButtonClassName } from '../../styles/sidebar.ts'
  import { cn } from '../../styles/utils.ts'

  type State = { slot: string; sidebar: string; size: 'sm' | 'md'; active: boolean }

  let {
    ref = $bindable(null),
    class: className,
    render,
    size = 'md',
    isActive = false,
    children,
    ...restProps
  }: HTMLAnchorAttributes & {
    ref?: HTMLElement | null
    render?: useRender.RenderProp<State>
    size?: 'sm' | 'md'
    isActive?: boolean
  } = $props()

  const element = useRender({
    defaultTagName: 'a',
    get props() {
      return { ...restProps, class: cn(sidebarMenuSubButtonClassName, className) }
    },
    get render() {
      return render
    },
    get state() {
      return { slot: 'sidebar-menu-sub-button', sidebar: 'menu-sub-button', size, active: isActive }
    },
    ref: (node: HTMLElement | null) => {
      ref = node
    },
  })
</script>

<element.component {...element.props} {children} />
