import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<!-- Each level written out: a Group sits inside the Item it belongs to. -->
<hamur-tree class="tree" id="files" aria-label="Files">
  <hamur-tree-item class="tree-item" value="src">
    <hamur-tree-item-content class="tree-row">
      <hamur-tree-item-toggle keep-mounted class="tree-toggle"
        ><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
          <path d="M6 4l4 4-4 4" /></svg
      ></hamur-tree-item-toggle>
      <hamur-tree-item-text class="tree-text">src</hamur-tree-item-text>
    </hamur-tree-item-content>
    <hamur-tree-group class="tree-group">
      <hamur-tree-item class="tree-item" value="components">
        <hamur-tree-item-content class="tree-row">
          <hamur-tree-item-toggle keep-mounted class="tree-toggle"
            ><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
              <path d="M6 4l4 4-4 4" /></svg
          ></hamur-tree-item-toggle>
          <hamur-tree-item-text class="tree-text">components</hamur-tree-item-text>
        </hamur-tree-item-content>
        <hamur-tree-group class="tree-group">
          <hamur-tree-item class="tree-item" value="button">
            <hamur-tree-item-content class="tree-row">
              <hamur-tree-item-toggle keep-mounted class="tree-toggle"
                ><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                  <path d="M6 4l4 4-4 4" /></svg
              ></hamur-tree-item-toggle>
              <hamur-tree-item-text class="tree-text">Button.tsx</hamur-tree-item-text>
            </hamur-tree-item-content>
          </hamur-tree-item>
          <hamur-tree-item class="tree-item" value="dialog">
            <hamur-tree-item-content class="tree-row">
              <hamur-tree-item-toggle keep-mounted class="tree-toggle"
                ><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                  <path d="M6 4l4 4-4 4" /></svg
              ></hamur-tree-item-toggle>
              <hamur-tree-item-text class="tree-text">Dialog.tsx</hamur-tree-item-text>
            </hamur-tree-item-content>
          </hamur-tree-item>
        </hamur-tree-group>
      </hamur-tree-item>
      <hamur-tree-item class="tree-item" value="index">
        <hamur-tree-item-content class="tree-row">
          <hamur-tree-item-toggle keep-mounted class="tree-toggle"
            ><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
              <path d="M6 4l4 4-4 4" /></svg
          ></hamur-tree-item-toggle>
          <hamur-tree-item-text class="tree-text">index.ts</hamur-tree-item-text>
        </hamur-tree-item-content>
      </hamur-tree-item>
    </hamur-tree-group>
  </hamur-tree-item>
  <hamur-tree-item class="tree-item" value="public">
    <hamur-tree-item-content class="tree-row">
      <hamur-tree-item-toggle keep-mounted class="tree-toggle"
        ><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
          <path d="M6 4l4 4-4 4" /></svg
      ></hamur-tree-item-toggle>
      <hamur-tree-item-text class="tree-text">public</hamur-tree-item-text>
    </hamur-tree-item-content>
    <hamur-tree-group class="tree-group">
      <hamur-tree-item class="tree-item" value="favicon">
        <hamur-tree-item-content class="tree-row">
          <hamur-tree-item-toggle keep-mounted class="tree-toggle"
            ><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
              <path d="M6 4l4 4-4 4" /></svg
          ></hamur-tree-item-toggle>
          <hamur-tree-item-text class="tree-text">favicon.svg</hamur-tree-item-text>
        </hamur-tree-item-content>
      </hamur-tree-item>
    </hamur-tree-group>
  </hamur-tree-item>
  <hamur-tree-item class="tree-item" value="package">
    <hamur-tree-item-content class="tree-row">
      <hamur-tree-item-toggle keep-mounted class="tree-toggle"
        ><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
          <path d="M6 4l4 4-4 4" /></svg
      ></hamur-tree-item-toggle>
      <hamur-tree-item-text class="tree-text">package.json</hamur-tree-item-text>
    </hamur-tree-item-content>
  </hamur-tree-item>
  <hamur-tree-item class="tree-item" value="readme">
    <hamur-tree-item-content class="tree-row">
      <hamur-tree-item-toggle keep-mounted class="tree-toggle"
        ><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
          <path d="M6 4l4 4-4 4" /></svg
      ></hamur-tree-item-toggle>
      <hamur-tree-item-text class="tree-text">README.md</hamur-tree-item-text>
    </hamur-tree-item-content>
  </hamur-tree-item>
</hamur-tree>

<style>
  hamur-tree,
  hamur-tree-item,
  hamur-tree-group {
    display: block;
  }
</style>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/tree')
      const document = webDocument(el)

      // The value and the open parents can be any values, so they are properties.
      const tree = document.querySelector('#files')
      tree.expanded = ['src']
      tree.value = 'index'
    })()
  },
})
