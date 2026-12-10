import { defineIsland } from '@hamur/adapter-html'

export default defineIsland({
  render: () => `<hamur-field class="field">
  <hamur-field-label>Signature</hamur-field-label>
  <hamur-signature-pad class="signature-pad">
    <hamur-signature-pad-control class="signature-pad-control">
      <hamur-signature-pad-guide class="signature-pad-guide">×</hamur-signature-pad-guide>
      <hamur-signature-pad-strokes><svg></svg></hamur-signature-pad-strokes>
    </hamur-signature-pad-control>
    <hamur-signature-pad-undo
      ><button type="button" class="button signature-pad-button">
        Undo
      </button></hamur-signature-pad-undo
    >
    <hamur-signature-pad-redo
      ><button type="button" class="button signature-pad-button">
        Redo
      </button></hamur-signature-pad-redo
    >
    <hamur-signature-pad-clear
      ><button type="button" class="button signature-pad-button">
        Clear
      </button></hamur-signature-pad-clear
    >
  </hamur-signature-pad>
  <hamur-field-description class="muted">
    Sign with your mouse, finger or a pen. Ctrl+Z undoes, Ctrl+Y redoes and Delete clears.
  </hamur-field-description>
</hamur-field>`,
  hydrate() {
    void (async () => {
      await import('@hamur/ui-web/field')
      await import('@hamur/ui-web/signature-pad')
    })()
  },
})
