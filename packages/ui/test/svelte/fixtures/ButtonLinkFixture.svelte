<script lang="ts">
  import { Button } from '../../../svelte/button'
</script>

<Button variant="link" nativeButton={false}>
  {#snippet render(props)}
    <a {...props} href="#docs">{@render props.children?.()}</a>
  {/snippet}
  Docs
</Button>
