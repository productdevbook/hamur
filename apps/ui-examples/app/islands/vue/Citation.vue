<script setup lang="ts">
import { Citation } from '@hamur/ui-vue/citation'
import { play } from './_play'

const sources = [
  {
    id: 'html',
    title: 'HTML Living Standard',
    href: 'https://html.spec.whatwg.org/multipage/semantics-other.html',
    excerpt: 'HTML does not have a dedicated mechanism for marking up footnotes.',
  },
  {
    id: 'wcag',
    title: 'WCAG 2.2',
    href: 'https://www.w3.org/TR/WCAG22/',
    excerpt: 'Content shown on hover or focus can be dismissed, hovered and stays in place.',
  },
  {
    id: 'aria',
    title: 'WAI-ARIA 1.2',
    href: 'https://www.w3.org/TR/wai-aria-1.2/',
    excerpt: 'A window that takes over the page needs an accessible name.',
  },
]
</script>

<template>
  <Citation.Root :sources="sources" :references="['html', ['wcag', 'aria']]" v-bind="play('Root')">
    <div class="citation-demo">
      <p class="citation-answer">
        A footnote is a link in superscript that leads to its note and back.
        <Citation.Trigger class="citation-marker" sources="html" v-bind="play('Trigger')" /> A
        preview that opens on hover must also open from the keyboard.
        <Citation.Trigger
          class="citation-marker"
          :sources="['wcag', 'aria']"
          v-bind="play('Trigger')"
        />
      </p>
      <Citation.List class="citation-list" v-bind="play('List')">
        <Citation.ListItem
          v-for="source in sources"
          :key="source.id"
          class="citation-entry"
          :source="source.id"
          v-bind="play('ListItem')"
        >
          <a class="citation-link" :href="source.href">{{ source.title }}</a>
          <Citation.BackLink class="citation-link" v-bind="play('BackLink')" />
        </Citation.ListItem>
      </Citation.List>
    </div>
    <Citation.Portal v-bind="play('Portal')">
      <Citation.Positioner :side-offset="8" v-bind="play('Positioner')">
        <Citation.Popup class="citation-popup" v-bind="play('Popup')">
          <Citation.Arrow class="citation-arrow" v-bind="play('Arrow')" />
          <Citation.Title class="popover-title" v-bind="play('Title')" />
          <Citation.Page
            v-for="source in sources"
            :key="source.id"
            :source="source.id"
            v-bind="play('Page')"
          >
            <a class="citation-link" :href="source.href">{{ source.title }}</a>
            <p class="muted">{{ source.excerpt }}</p>
          </Citation.Page>
          <div class="citation-pager">
            <Citation.Previous class="citation-control" v-bind="play('Previous')"
              >‹</Citation.Previous
            >
            <Citation.Next class="citation-control" v-bind="play('Next')">›</Citation.Next>
            <Citation.Status class="citation-status" v-bind="play('Status')" />
          </div>
          <div class="citation-actions">
            <Citation.ListLink class="citation-link" v-bind="play('ListLink')" />
            <Citation.Close class="citation-control" v-bind="play('Close')">Close</Citation.Close>
          </div>
        </Citation.Popup>
      </Citation.Positioner>
    </Citation.Portal>
  </Citation.Root>
</template>
