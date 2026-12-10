<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Avatar as AvatarPrimitive, type AvatarImageProps } from '@hamur/ui-svelte/avatar'
  import { avatarImageClassName } from '../../styles/avatar.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: Omit<AvatarImageProps, 'src' | 'sizes'> & {
    src?: string
    sizes?: string
    class?: ClassValue
    ref?: HTMLElementTagNameMap['img'] | null
  } = $props()
</script>

<AvatarPrimitive.Image
  bind:ref
  data-slot="avatar-image"
  class={cn(avatarImageClassName, className)}
  {...restProps}
/>
