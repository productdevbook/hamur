<script lang="ts">
  import { Button } from '../../../svelte/button'

  let { props = {}, text = 'Save' }: { props?: Record<string, any>; text?: string } = $props()
</script>

<Button {...props}>{text}</Button>
