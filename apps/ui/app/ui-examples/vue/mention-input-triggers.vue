<script setup lang="ts">
import { ref } from 'vue'
import type { MentionInputQuery } from '@hamur/ui-vue/mention-input'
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
} from '@/components/ui/mention-input'

const people = ['Alice', 'Ben', 'Chloé', 'Dmitri', 'Emma', 'Farah']
const channels = ['general', 'design', 'engineering', 'releases', 'random']
const triggers = ['@', '#']

const trigger = ref('@')
const onQueryChange = (query: MentionInputQuery | null) => {
  if (query) trigger.value = query.trigger
}
</script>

<!-- The popup lists people after @ and channels after #: the app swaps `items` on the query's trigger. -->
<template>
  <MentionInput
    :trigger="triggers"
    :items="trigger === '#' ? channels : people"
    @query-change="onQueryChange"
  >
    <MentionInputInput
      aria-label="Message"
      placeholder="Message the team. Type @ for people, # for channels."
      class="w-md max-w-full"
    />
    <MentionInputPortal>
      <MentionInputPositioner>
        <MentionInputPopup>
          <MentionInputEmpty>No matches.</MentionInputEmpty>
          <MentionInputList :aria-label="trigger === '#' ? 'Channels' : 'People'">
            <MentionInputCollection v-slot="item">
              <MentionInputItem :key="item" :value="item">{{ item }}</MentionInputItem>
            </MentionInputCollection>
          </MentionInputList>
        </MentionInputPopup>
      </MentionInputPositioner>
    </MentionInputPortal>
  </MentionInput>
</template>
