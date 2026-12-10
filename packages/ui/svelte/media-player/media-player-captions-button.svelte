<script lang="ts">
  import type { VariantProps } from 'class-variance-authority'
  import type { ClassValue } from 'svelte/elements'
  import {
    MediaPlayer as MediaPlayerPrimitive,
    type MediaPlayerCaptionsButtonProps,
  } from '@hamur/ui-svelte/media-player'
  import {
    mediaPlayerButtonClassName,
    mediaPlayerCaptionsButtonClassName,
  } from '../../styles/media-player.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  let {
    ref = $bindable(null),
    class: className,
    variant = 'ghost',
    size = 'icon-sm',
    children,
    ...restProps
  }: MediaPlayerCaptionsButtonProps & {
    class?: ClassValue
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  } = $props()
</script>

<MediaPlayerPrimitive.CaptionsButton
  bind:ref
  data-slot="media-player-captions-button"
  class={cn(
    buttonVariants({ variant, size }),
    mediaPlayerButtonClassName,
    mediaPlayerCaptionsButtonClassName,
    className,
  )}
  {...restProps}
>
  {#if children}
    {@render children()}
  {:else}
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <rect width="18" height="14" x="3" y="5" rx="2" ry="2" />
      <path d="M7 15h4M15 15h2M7 11h2M13 11h4" />
    </svg>
  {/if}
</MediaPlayerPrimitive.CaptionsButton>
