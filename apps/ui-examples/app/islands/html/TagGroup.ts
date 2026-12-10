import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<div class="stack">
  <hamur-tag-group class="tag-group" id="labels" aria-label="Labels">
    <hamur-tag-group-empty class="tag-group-empty">No labels.</hamur-tag-group-empty>
  </hamur-tag-group>
  <div>
    <button type="button" class="button" id="reset-labels">Reset labels</button>
  </div>
</div>

<template id="label-tag">
  <hamur-tag-group-tag class="tag-group-tag">
    <hamur-tag-group-tag-content class="tag-group-chip">
      <hamur-tag-group-tag-text class="tag-group-text"></hamur-tag-group-tag-text>
      <hamur-tag-group-tag-remove class="tag-group-remove">
        <button type="button">
          <svg class="tags-input-icon" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M4 4l8 8M12 4l-8 8" />
          </svg>
        </button>
      </hamur-tag-group-tag-remove>
    </hamur-tag-group-tag-content>
  </hamur-tag-group-tag>
</template>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/tag-group')
      const document = webDocument(el)

      const initial = ['bug', 'docs', 'performance', 'good first issue']
      const group = document.querySelector('#labels')
      const template = document.querySelector('#label-tag')

      // The tags are your markup: one per label, its value a property.
      function render(labels: string[]) {
        for (const tag of group.querySelectorAll('hamur-tag-group-tag')) tag.remove()
        const empty = group.querySelector('hamur-tag-group-empty')
        for (const label of labels) {
          const tag = template.content.firstElementChild.cloneNode(true)
          tag.value = label
          empty.before(tag)
        }
      }

      group.onRemove = (values: string[]) => {
        for (const tag of group.querySelectorAll('hamur-tag-group-tag'))
          if (values.includes(tag.value)) tag.remove()
      }
      document.querySelector('#reset-labels').addEventListener('click', () => render(initial))
      render(initial)
    })()
  },
})
