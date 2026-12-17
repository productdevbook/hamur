<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import type { VariantProps } from 'class-variance-authority'
  import { Sidebar as SidebarPrimitive } from '@hamur/ui-svelte/sidebar'
  import type { SidebarSubmenuTriggerProps } from '@hamur/ui-svelte/sidebar'
  import { sidebarMenuButtonVariants, sidebarSubmenuChevronClassName } from '../../styles/sidebar.ts'
  import { cn } from '../../styles/utils.ts'

  type Variants = VariantProps<typeof sidebarMenuButtonVariants>

  let {
    ref = $bindable(null),
    class: className,
    variant = 'default',
    size = 'default',
    children,
    ...restProps
  }: SidebarSubmenuTriggerProps & { class?: ClassValue } & Variants = $props()
</script>

<SidebarPrimitive.SubmenuTrigger
  bind:ref
  data-sidebar="submenu-trigger"
  data-size={size}
  class={cn(sidebarMenuButtonVariants({ variant, size }), className)}
  {...restProps}
>
  {@render children?.()}
  <!-- lucide's `ChevronRight`, inline and hidden from assistive technology. -->
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    class={sidebarSubmenuChevronClassName}
  >
    <path d="m9 18 6-6-6-6" />
  </svg>
</SidebarPrimitive.SubmenuTrigger>
