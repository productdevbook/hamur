import { defineIsland } from '@hamur/adapter-html'
import { webDocument, type WebElement } from '../../web-document'

export default defineIsland({
  render: () => `<hamur-field class="field">
  <hamur-field-label><label for="topics-input">Topics</label></hamur-field-label>
  <hamur-tags-input class="tags-input" id="topics">
    <hamur-tags-input-list class="tags-input-list"></hamur-tags-input-list>
    <hamur-tags-input-input>
      <input id="topics-input" class="tags-input-input" placeholder="Add a topic" />
    </hamur-tags-input-input>
    <hamur-tags-input-clear class="tags-input-clear">
      <button type="button" aria-label="Remove all topics">
        <svg class="tags-input-icon" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M4 4l8 8M12 4l-8 8" />
        </svg>
      </button>
    </hamur-tags-input-clear>
  </hamur-tags-input>
  <hamur-field-description class="muted">
    Press Enter or type a comma to add a topic.
  </hamur-field-description>
</hamur-field>

<template id="topic-tag">
  <hamur-tags-input-tag class="tags-input-tag">
    <hamur-tags-input-tag-content class="tags-input-chip">
      <hamur-tags-input-tag-text class="tags-input-text"></hamur-tags-input-tag-text>
      <hamur-tags-input-tag-remove class="tags-input-remove">
        <button type="button">
          <svg class="tags-input-icon" viewBox="0 0 16 16" aria-hidden="true">
            <path d="M4 4l8 8M12 4l-8 8" />
          </svg>
        </button>
      </hamur-tags-input-tag-remove>
    </hamur-tags-input-tag-content>
  </hamur-tags-input-tag>
</template>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/field')
      await import('@hamur/ui-web/tags-input')
      const document = webDocument(el)

      const root = document.querySelector('#topics')
      const list = root.querySelector('hamur-tags-input-list')
      const template = document.querySelector('#topic-tag')

      // The tags are your markup: one per value, kept in the value's order.
      function render(values: string[]) {
        const tags = new Map<string, WebElement>(
          [...list.children].map((tag) => [(tag as WebElement).value, tag as WebElement]),
        )
        for (const [value, tag] of tags) if (!values.includes(value)) tag.remove()
        for (const value of values) {
          const tag: WebElement =
            tags.get(value) ?? template.content.firstElementChild.cloneNode(true)
          if (!tags.has(value)) tag.value = value
          list.append(tag)
        }
      }

      root.addEventListener('valuechange', (event) => render(event.detail.value))
      root.value = ['react', 'vue', 'svelte']
      render(root.value)
    })()
  },
})
