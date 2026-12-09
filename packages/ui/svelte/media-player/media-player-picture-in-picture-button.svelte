<script lang="ts">
  import type { VariantProps } from 'class-variance-authority'
  import type { ClassValue } from 'svelte/elements'
  import {
    MediaPlayer as MediaPlayerPrimitive,
    type MediaPlayerPictureInPictureButtonProps,
  } from '@hamur/ui-svelte/media-player'
  import {
    mediaPlayerButtonClassName,
    mediaPlayerPictureInPictureButtonClassName,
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
  }: MediaPlayerPictureInPictureButtonProps & {
    class?: ClassValue
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  } = $props()
</script>

<MediaPlayerPrimitive.PictureInPictureButton
  bind:ref
  data-slot="media-player-picture-in-picture-button"
  class={cn(
    buttonVariants({ variant, size }),
    mediaPlayerButtonClassName,
    mediaPlayerPictureInPictureButtonClassName,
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
      <path d="M21 9V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v10c0 1.1.9 2 2 2h4" />
      <rect width="10" height="7" x="12" y="13" rx="2" />
    </svg>
  {/if}
</MediaPlayerPrimitive.PictureInPictureButton>
