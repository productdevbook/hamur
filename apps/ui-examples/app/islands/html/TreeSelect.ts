import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<hamur-tree-select id="file" name="file">
  <hamur-tree-select-trigger class="select-trigger">
    <button type="button" aria-label="File">
      <hamur-tree-select-value placeholder="Choose a file"></hamur-tree-select-value>
      <hamur-tree-select-icon class="select-icon"></hamur-tree-select-icon>
    </button>
  </hamur-tree-select-trigger>
  <hamur-tree-select-portal>
    <hamur-tree-select-positioner class="select-positioner">
      <hamur-tree-select-popup class="select-popup">
        <hamur-tree-select-tree class="tree" aria-label="Files">
          <hamur-tree-select-item class="tree-item" value="src">
            <hamur-tree-select-item-content class="tree-row">
              <hamur-tree-select-item-toggle keep-mounted class="tree-toggle"
                ><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                  <path d="M6 4l4 4-4 4" /></svg
              ></hamur-tree-select-item-toggle>
              <hamur-tree-select-item-text class="tree-text">src</hamur-tree-select-item-text>
            </hamur-tree-select-item-content>
            <hamur-tree-select-group class="tree-group">
              <hamur-tree-select-item class="tree-item" value="components">
                <hamur-tree-select-item-content class="tree-row">
                  <hamur-tree-select-item-toggle keep-mounted class="tree-toggle"
                    ><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                      <path d="M6 4l4 4-4 4" /></svg
                  ></hamur-tree-select-item-toggle>
                  <hamur-tree-select-item-text class="tree-text"
                    >components</hamur-tree-select-item-text
                  >
                </hamur-tree-select-item-content>
                <hamur-tree-select-group class="tree-group">
                  <hamur-tree-select-item class="tree-item" value="button">
                    <hamur-tree-select-item-content class="tree-row">
                      <hamur-tree-select-item-toggle keep-mounted class="tree-toggle"
                        ><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                          <path d="M6 4l4 4-4 4" /></svg
                      ></hamur-tree-select-item-toggle>
                      <hamur-tree-select-item-text class="tree-text"
                        >Button.tsx</hamur-tree-select-item-text
                      >
                    </hamur-tree-select-item-content>
                  </hamur-tree-select-item>
                  <hamur-tree-select-item class="tree-item" value="dialog">
                    <hamur-tree-select-item-content class="tree-row">
                      <hamur-tree-select-item-toggle keep-mounted class="tree-toggle"
                        ><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                          <path d="M6 4l4 4-4 4" /></svg
                      ></hamur-tree-select-item-toggle>
                      <hamur-tree-select-item-text class="tree-text"
                        >Dialog.tsx</hamur-tree-select-item-text
                      >
                    </hamur-tree-select-item-content>
                  </hamur-tree-select-item>
                </hamur-tree-select-group>
              </hamur-tree-select-item>
              <hamur-tree-select-item class="tree-item" value="index">
                <hamur-tree-select-item-content class="tree-row">
                  <hamur-tree-select-item-toggle keep-mounted class="tree-toggle"
                    ><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                      <path d="M6 4l4 4-4 4" /></svg
                  ></hamur-tree-select-item-toggle>
                  <hamur-tree-select-item-text class="tree-text"
                    >index.ts</hamur-tree-select-item-text
                  >
                </hamur-tree-select-item-content>
              </hamur-tree-select-item>
            </hamur-tree-select-group>
          </hamur-tree-select-item>
          <hamur-tree-select-item class="tree-item" value="public">
            <hamur-tree-select-item-content class="tree-row">
              <hamur-tree-select-item-toggle keep-mounted class="tree-toggle"
                ><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                  <path d="M6 4l4 4-4 4" /></svg
              ></hamur-tree-select-item-toggle>
              <hamur-tree-select-item-text class="tree-text">public</hamur-tree-select-item-text>
            </hamur-tree-select-item-content>
            <hamur-tree-select-group class="tree-group">
              <hamur-tree-select-item class="tree-item" value="favicon">
                <hamur-tree-select-item-content class="tree-row">
                  <hamur-tree-select-item-toggle keep-mounted class="tree-toggle"
                    ><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                      <path d="M6 4l4 4-4 4" /></svg
                  ></hamur-tree-select-item-toggle>
                  <hamur-tree-select-item-text class="tree-text"
                    >favicon.svg</hamur-tree-select-item-text
                  >
                </hamur-tree-select-item-content>
              </hamur-tree-select-item>
            </hamur-tree-select-group>
          </hamur-tree-select-item>
          <hamur-tree-select-item class="tree-item" value="package">
            <hamur-tree-select-item-content class="tree-row">
              <hamur-tree-select-item-toggle keep-mounted class="tree-toggle"
                ><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                  <path d="M6 4l4 4-4 4" /></svg
              ></hamur-tree-select-item-toggle>
              <hamur-tree-select-item-text class="tree-text"
                >package.json</hamur-tree-select-item-text
              >
            </hamur-tree-select-item-content>
          </hamur-tree-select-item>
          <hamur-tree-select-item class="tree-item" value="readme">
            <hamur-tree-select-item-content class="tree-row">
              <hamur-tree-select-item-toggle keep-mounted class="tree-toggle"
                ><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                  <path d="M6 4l4 4-4 4" /></svg
              ></hamur-tree-select-item-toggle>
              <hamur-tree-select-item-text class="tree-text">README.md</hamur-tree-select-item-text>
            </hamur-tree-select-item-content>
          </hamur-tree-select-item>
        </hamur-tree-select-tree>
      </hamur-tree-select-popup>
    </hamur-tree-select-positioner>
  </hamur-tree-select-portal>
</hamur-tree-select>

<style>
  hamur-tree-select-popup,
  hamur-tree-select-tree,
  hamur-tree-select-item,
  hamur-tree-select-group {
    display: block;
  }
</style>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/tree-select')
      const document = webDocument(el)

      // The value and the open parents can be any values, so they are properties.
      const select = document.querySelector('#file')
      select.expanded = ['src']
      select.value = 'index'
    })()
  },
})
