<script lang="ts">
  import { Button } from '@hamur/ui-svelte/button'

  let loading = $state(false)
  const labelId = $props.id()
</script>

<Button
  class="button"
  disabled={loading}
  focusableWhenDisabled
  aria-labelledby={labelId}
  onclick={() => {
    loading = true
    setTimeout(() => (loading = false), 4000)
  }}
>
  <span id={labelId}>{loading ? 'Submitting' : 'Submit'}</span>
</Button>
