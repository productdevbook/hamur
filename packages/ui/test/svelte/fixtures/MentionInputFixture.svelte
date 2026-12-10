<script lang="ts">
  import {
    MentionInput,
    MentionInputCollection,
    MentionInputEmpty,
    MentionInputInput,
    MentionInputItem,
    MentionInputList,
    MentionInputPopup,
    MentionInputPortal,
    MentionInputPositioner,
  } from '../../../svelte/mention-input'

  let {
    label,
    listLabel,
    people,
  }: { label: string; listLabel: string; people: string[] } = $props()
</script>

<MentionInput items={people}>
  <MentionInputInput class="mt-7" aria-label={label} />
  <MentionInputPortal>
    <MentionInputPositioner>
      <MentionInputPopup>
        <MentionInputEmpty>No one found.</MentionInputEmpty>
        <MentionInputList aria-label={listLabel}>
          <MentionInputCollection>
            {#snippet children(person: string)}
              <MentionInputItem value={person}>{person}</MentionInputItem>
            {/snippet}
          </MentionInputCollection>
        </MentionInputList>
      </MentionInputPopup>
    </MentionInputPositioner>
  </MentionInputPortal>
</MentionInput>
