import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<div class="stack">
  <h3 id="transfer-list-upgrades" class="transfer-list-heading">Upgrades</h3>
  <hamur-transfer-list class="transfer-list" id="upgrades" aria-labelledby="transfer-list-upgrades">
    <hamur-transfer-list-source class="transfer-list-side">
      <hamur-transfer-list-label class="transfer-list-label">Available</hamur-transfer-list-label>
      <hamur-transfer-list-list class="transfer-list-list">
        <template>
          <hamur-transfer-list-item class="transfer-list-item">
            <hamur-transfer-list-item-indicator class="transfer-list-item-indicator">
              ✓
            </hamur-transfer-list-item-indicator>
            <hamur-transfer-list-item-text
              class="transfer-list-item-text"
            ></hamur-transfer-list-item-text>
          </hamur-transfer-list-item>
        </template>
      </hamur-transfer-list-list>
      <hamur-transfer-list-empty class="transfer-list-empty">
        Every upgrade is chosen
      </hamur-transfer-list-empty>
    </hamur-transfer-list-source>
    <div class="transfer-list-actions">
      <hamur-transfer-list-action action="moveToTarget">
        <button type="button" class="button">Add</button>
      </hamur-transfer-list-action>
      <hamur-transfer-list-action action="moveAllToTarget">
        <button type="button" class="button button-square">
          <svg
            class="transfer-list-icon"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path d="M6 7l5 5-5 5M13 7l5 5-5 5" />
          </svg>
        </button>
      </hamur-transfer-list-action>
      <hamur-transfer-list-action action="moveToSource">
        <button type="button" class="button">Remove</button>
      </hamur-transfer-list-action>
      <hamur-transfer-list-action action="moveAllToSource">
        <button type="button" class="button button-square transfer-list-back">
          <svg
            class="transfer-list-icon"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path d="M6 7l5 5-5 5M13 7l5 5-5 5" />
          </svg>
        </button>
      </hamur-transfer-list-action>
    </div>
    <hamur-transfer-list-target class="transfer-list-side">
      <hamur-transfer-list-label class="transfer-list-label">Chosen</hamur-transfer-list-label>
      <hamur-transfer-list-list class="transfer-list-list">
        <template>
          <hamur-transfer-list-item class="transfer-list-item">
            <hamur-transfer-list-item-indicator class="transfer-list-item-indicator">
              ✓
            </hamur-transfer-list-item-indicator>
            <hamur-transfer-list-item-text
              class="transfer-list-item-text"
            ></hamur-transfer-list-item-text>
          </hamur-transfer-list-item>
        </template>
      </hamur-transfer-list-list>
      <hamur-transfer-list-empty class="transfer-list-empty"
        >No upgrades chosen</hamur-transfer-list-empty
      >
    </hamur-transfer-list-target>
  </hamur-transfer-list>
  <p class="muted">
    Enter moves the selected upgrades, or the focused one, to the other list; Delete moves them
    back.
  </p>
</div>

<style>
  hamur-transfer-list-source,
  hamur-transfer-list-target,
  hamur-transfer-list-list,
  hamur-transfer-list-item {
    display: block;
  }
</style>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/transfer-list')
      const document = webDocument(el)

      // The items are a property; each List renders its template once per item its side shows, and an
      // ItemText with no content of its own shows the item's label.
      document.querySelector('#upgrades').items = [
        'Leather seats',
        'Front seat warmers',
        'Rear bike rack',
        'Rear seat warmers',
        'Sunroof',
        'Tow hitch',
      ]
    })()
  },
})
