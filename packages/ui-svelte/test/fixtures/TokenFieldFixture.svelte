<script lang="ts">
  import { TokenField } from '../../src/token-field'

  let { actionsRef }: { actionsRef: { current: any } } = $props()
  const value = [
    { type: 'text' as const, text: 'Ask ' },
    { type: 'token' as const, text: '@Alice' },
  ]
</script>

<form>
  <TokenField.Root name="message" defaultValue={value} {actionsRef}>
    <TokenField.Input aria-label="Message" />
  </TokenField.Root>
</form>
