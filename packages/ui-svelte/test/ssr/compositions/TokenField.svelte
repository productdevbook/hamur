<script lang="ts">
  import { TokenField } from '../../../src/token-field'

  const people = ['Alice', 'Alan', 'Bob']
  const value = [
    { type: 'text' as const, text: 'Ask ' },
    { type: 'token' as const, text: '@Alice' },
  ]
</script>

<TokenField.Root items={people} name="message" defaultValue={value}>
  <TokenField.Input aria-label="Message" />
  <TokenField.Portal>
    <TokenField.Positioner>
      <TokenField.Popup>
        <TokenField.Empty>No people found.</TokenField.Empty>
        <TokenField.List aria-label="People">
          <TokenField.Collection>
            {#snippet children(person: string)}
              <TokenField.Item value={person}>{person}</TokenField.Item>
            {/snippet}
          </TokenField.Collection>
        </TokenField.List>
      </TokenField.Popup>
    </TokenField.Positioner>
  </TokenField.Portal>
</TokenField.Root>
