<script lang="ts">
  import type { MentionInputQuery } from '@hamur/ui-svelte/mention-input'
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
  } from '#lib/components/ui/mention-input/index.js'

  const people = ['Alice', 'Ben', 'Chloé', 'Dmitri', 'Emma', 'Farah']
  const channels = ['general', 'design', 'engineering', 'releases', 'random']

  let trigger = $state('@')
  const onQueryChange = (query: MentionInputQuery | null) => {
    if (query) trigger = query.trigger
  }
</script>

<!-- The popup lists people after @ and channels after #: the app swaps `items` on the query's trigger. -->
<MentionInput trigger={['@', '#']} items={trigger === '#' ? channels : people} {onQueryChange}>
  <MentionInputInput
    aria-label="Message"
    placeholder="Message the team. Type @ for people, # for channels."
    class="w-md max-w-full"
  />
  <MentionInputPortal>
    <MentionInputPositioner>
      <MentionInputPopup>
        <MentionInputEmpty>No matches.</MentionInputEmpty>
        <MentionInputList aria-label={trigger === '#' ? 'Channels' : 'People'}>
          <MentionInputCollection>
            {#snippet children(item: string)}
              <MentionInputItem value={item}>{item}</MentionInputItem>
            {/snippet}
          </MentionInputCollection>
        </MentionInputList>
      </MentionInputPopup>
    </MentionInputPositioner>
  </MentionInputPortal>
</MentionInput>
