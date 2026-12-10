<script lang="ts">
  import { MentionInput } from '../../../src/mention-input'

  const people = ['Alice', 'Alan', 'Bob']
</script>

<MentionInput.Root items={people}>
  <MentionInput.Input aria-label="Comment" />
  <MentionInput.Portal>
    <MentionInput.Positioner>
      <MentionInput.Popup>
        <MentionInput.Empty>No people found.</MentionInput.Empty>
        <MentionInput.List aria-label="People">
          <MentionInput.Collection>
            {#snippet children(person: string)}
              <MentionInput.Item value={person}>{person}</MentionInput.Item>
            {/snippet}
          </MentionInput.Collection>
        </MentionInput.List>
      </MentionInput.Popup>
    </MentionInput.Positioner>
  </MentionInput.Portal>
</MentionInput.Root>
