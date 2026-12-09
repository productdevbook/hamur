<script lang="ts">
  import { Avatar } from '../../src/avatar'

  let {
    src = undefined,
    delay = 0,
    showImage = true,
    keepMounted = false,
    onLoadingStatusChange = undefined,
  }: {
    src?: string | undefined
    delay?: number
    showImage?: boolean
    keepMounted?: boolean
    onLoadingStatusChange?: ((status: string) => void) | undefined
  } = $props()
</script>

<Avatar.Root data-testid="root">
  {#if showImage}
    <Avatar.Image data-testid="image" {src} {keepMounted} {onLoadingStatusChange} />
  {/if}
  <Avatar.Fallback data-testid="fallback" {delay}>AC</Avatar.Fallback>
</Avatar.Root>
