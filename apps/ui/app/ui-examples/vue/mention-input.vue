<script setup lang="ts">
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

interface Person {
  label: string
  handle: string
}

const people: Person[] = [
  { label: 'Alice Johnson', handle: 'alice' },
  { label: 'Ben Okafor', handle: 'ben' },
  { label: 'Chloé Martin', handle: 'chloe' },
  { label: 'Dmitri Ivanov', handle: 'dmitri' },
  { label: 'Emma Larsen', handle: 'emma' },
  { label: 'Farah Haddad', handle: 'farah' },
]

const insertText = (person: Person, trigger: string) => `${trigger}${person.handle}`
</script>

<template>
  <MentionInput :items="people" :item-to-insert-text="insertText">
    <MentionInputInput
      aria-label="Comment"
      placeholder="Leave a comment. Type @ to mention a teammate."
      class="w-md max-w-full"
    />
    <MentionInputPortal>
      <MentionInputPositioner>
        <MentionInputPopup>
          <MentionInputEmpty>No teammates found.</MentionInputEmpty>
          <MentionInputList aria-label="Teammates">
            <MentionInputCollection v-slot="person">
              <MentionInputItem :key="person.handle" :value="person">
                {{ person.label }}
                <span class="ms-auto text-xs text-muted-foreground">@{{ person.handle }}</span>
              </MentionInputItem>
            </MentionInputCollection>
          </MentionInputList>
        </MentionInputPopup>
      </MentionInputPositioner>
    </MentionInputPortal>
  </MentionInput>
</template>
