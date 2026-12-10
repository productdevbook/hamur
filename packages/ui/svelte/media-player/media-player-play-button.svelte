<script lang="ts">
  import type { VariantProps } from 'class-variance-authority'
  import type { ClassValue } from 'svelte/elements'
  import {
    MediaPlayer as MediaPlayerPrimitive,
    type MediaPlayerPlayButtonProps,
  } from '@hamur/ui-svelte/media-player'
  import {
    mediaPlayerButtonClassName,
    mediaPlayerPauseIconClassName,
    mediaPlayerPlayButtonClassName,
    mediaPlayerPlayIconClassName,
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
  }: MediaPlayerPlayButtonProps & {
    class?: ClassValue
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  } = $props()
</script>

<MediaPlayerPrimitive.PlayButton
  bind:ref
  data-slot="media-player-play-button"
  class={cn(
    buttonVariants({ variant, size }),
    mediaPlayerButtonClassName,
    mediaPlayerPlayButtonClassName,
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
      class={mediaPlayerPlayIconClassName}
    >
      <path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z" />
    </svg>
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      class={mediaPlayerPauseIconClassName}
    >
      <rect x="14" y="3" width="5" height="18" rx="1" />
      <rect x="5" y="3" width="5" height="18" rx="1" />
    </svg>
  {/if}
</MediaPlayerPrimitive.PlayButton>
