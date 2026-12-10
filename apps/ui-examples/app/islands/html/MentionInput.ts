import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<hamur-mention-input id="comment">
  <label class="field">
    <span class="select-label">Comment</span>
    <hamur-mention-input-input>
      <textarea
        class="textarea mention-input"
        placeholder="Type @ to mention a teammate"
      ></textarea>
    </hamur-mention-input-input>
  </label>
  <hamur-mention-input-portal>
    <hamur-mention-input-positioner class="select-positioner" side-offset="6">
      <hamur-mention-input-popup class="select-popup mention-input-popup">
        <hamur-mention-input-empty class="combobox-empty"
          >No teammates found.</hamur-mention-input-empty
        >
        <hamur-mention-input-list class="select-list" aria-label="Teammates">
          <hamur-mention-input-item class="select-item mention-input-item" value="alice"
            >Alice Johnson
            <span class="mention-input-handle">@alice</span></hamur-mention-input-item
          >
          <hamur-mention-input-item class="select-item mention-input-item" value="ben"
            >Ben Okafor <span class="mention-input-handle">@ben</span></hamur-mention-input-item
          >
          <hamur-mention-input-item class="select-item mention-input-item" value="chloe"
            >Chloé Martin <span class="mention-input-handle">@chloe</span></hamur-mention-input-item
          >
          <hamur-mention-input-item class="select-item mention-input-item" value="dmitri"
            >Dmitri Ivanov
            <span class="mention-input-handle">@dmitri</span></hamur-mention-input-item
          >
          <hamur-mention-input-item class="select-item mention-input-item" value="emma"
            >Emma Larsen <span class="mention-input-handle">@emma</span></hamur-mention-input-item
          >
          <hamur-mention-input-item class="select-item mention-input-item" value="farah"
            >Farah Haddad <span class="mention-input-handle">@farah</span></hamur-mention-input-item
          >
        </hamur-mention-input-list>
      </hamur-mention-input-popup>
    </hamur-mention-input-positioner>
  </hamur-mention-input-portal>
</hamur-mention-input>

<style>
  hamur-mention-input-popup,
  hamur-mention-input-list,
  hamur-mention-input-item,
  hamur-mention-input-empty {
    display: block;
  }
</style>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/mention-input')
      const document = webDocument(el)

      const names: Record<string, string> = {
        alice: 'Alice Johnson',
        ben: 'Ben Okafor',
        chloe: 'Chloé Martin',
        dmitri: 'Dmitri Ivanov',
        emma: 'Emma Larsen',
        farah: 'Farah Haddad',
      }
      const root = document.querySelector('#comment')

      // The items are your markup, each with its handle as `value`; the list shows the ones that match.
      root.items = Object.keys(names)
      root.itemToStringValue = (handle: string) => names[handle]
      root.itemToInsertText = (handle: string, trigger: string) => `${trigger}${handle}`
    })()
  },
})
