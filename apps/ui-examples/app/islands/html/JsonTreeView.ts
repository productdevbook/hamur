import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render:
    () => `<!-- The template is the row of one node; the Root copies it per node, and each Group per member. -->
<hamur-json-tree-view
  class="json-tree"
  id="profile"
  aria-label="Profile"
  default-expanded-depth="2"
>
  <template>
    <hamur-json-tree-view-item class="json-tree-item">
      <hamur-json-tree-view-item-content class="json-tree-row">
        <hamur-json-tree-view-item-toggle keep-mounted class="json-tree-toggle">
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
            <path d="M6 4l4 4-4 4" />
          </svg>
        </hamur-json-tree-view-item-toggle>
        <hamur-json-tree-view-key class="json-tree-key"></hamur-json-tree-view-key>
        <hamur-json-tree-view-value class="json-tree-value"></hamur-json-tree-view-value>
        <hamur-json-tree-view-count class="json-tree-count"></hamur-json-tree-view-count>
      </hamur-json-tree-view-item-content>
      <hamur-json-tree-view-group></hamur-json-tree-view-group>
    </hamur-json-tree-view-item>
  </template>
</hamur-json-tree-view>

<style>
  hamur-json-tree-view,
  hamur-json-tree-view-item,
  hamur-json-tree-view-group {
    display: block;
  }
</style>`,
  hydrate(el) {
    void (async () => {
      const document = webDocument(el)

      // The value is any value, so it is a property, set before the element upgrades: the containers
      // open up to `default-expanded-depth` from the first value.
      const viewer = document.querySelector('#profile')
      viewer.value = {
        id: 4821,
        name: 'Ada Lovelace',
        active: true,
        roles: ['admin', 'editor'],
        address: { city: 'London', country: 'GB', geo: { lat: 51.5072, lng: -0.1276 } },
        manager: null,
      }
      await import('@hamur/ui-web/json-tree-view')
    })()
  },
})
