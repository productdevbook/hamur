<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Avatar as AvatarPrimitive, type AvatarRootProps } from '@hamur/ui-svelte/avatar'
  import { avatarClassName } from '../../styles/avatar.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    size = 'default',
    ...restProps
  }: AvatarRootProps & { class?: ClassValue; size?: 'default' | 'sm' | 'lg' } = $props()
</script>

<AvatarPrimitive.Root
  bind:ref
  data-slot="avatar"
  data-size={size}
  class={cn(avatarClassName, className)}
  {...restProps}
/>
