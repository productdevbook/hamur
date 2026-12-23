<script setup lang="ts">
import { Citation } from '@hamur/ui-vue/citation'

const notes = [
  { id: 'note-element', title: 'HTML has no footnote element.' },
  { id: 'note-link', title: 'A link in superscript is the form the standard suggests.' },
]
const references = ['note-element', 'note-link', 'note-element']
</script>

<template>
  <Citation.Root :sources="notes" :references="references">
    <div class="citation-demo">
      <p class="citation-answer">
        The platform has no element for a footnote<sup
          ><Citation.NoteRef class="citation-note" source="note-element" :occurrence="1" /></sup
        >, so a page links to a list<sup
          ><Citation.NoteRef class="citation-note" source="note-link" /></sup
        >. The list links back to each place that cites it<sup
          ><Citation.NoteRef class="citation-note" source="note-element" :occurrence="2" /></sup
        >.
      </p>
      <Citation.List class="citation-list">
        <Citation.ListItem
          v-for="note in notes"
          :key="note.id"
          class="citation-entry"
          :source="note.id"
        >
          {{ note.title }}
          <Citation.BackLink class="citation-link" :reference="1" />
          <Citation.BackLink class="citation-link" :reference="2" />
        </Citation.ListItem>
      </Citation.List>
    </div>
  </Citation.Root>
</template>
