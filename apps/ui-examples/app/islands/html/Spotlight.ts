import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<hamur-spotlight id="palette" hotkey="Mod+K">
  <hamur-spotlight-trigger>
    <button type="button" class="button">Open command palette</button>
  </hamur-spotlight-trigger>
  <hamur-spotlight-portal>
    <hamur-spotlight-backdrop class="backdrop"></hamur-spotlight-backdrop>
    <hamur-spotlight-popup class="dialog">
      <hamur-spotlight-title class="dialog-title">Command palette</hamur-spotlight-title>
      <hamur-spotlight-description class="muted">
        Type to filter. Up and Down move through the commands, Enter runs one, Escape closes.
      </hamur-spotlight-description>
      <label class="field">
        <span class="select-label">Search commands</span>
        <hamur-spotlight-input>
          <input class="input" placeholder="Type a command" />
        </hamur-spotlight-input>
      </label>
      <hamur-spotlight-empty>
        <div class="combobox-empty">No commands match.</div>
      </hamur-spotlight-empty>
      <hamur-spotlight-list class="select-list">
        <hamur-spotlight-group class="select-group">
          <hamur-spotlight-group-label class="select-group-label">Navigation</hamur-spotlight-group-label>
          <hamur-spotlight-item class="select-item plain" value="Go to Dashboard">Go to Dashboard</hamur-spotlight-item>
          <hamur-spotlight-item class="select-item plain" value="Go to Projects">Go to Projects</hamur-spotlight-item>
          <hamur-spotlight-item class="select-item plain" value="Go to Settings">Go to Settings</hamur-spotlight-item>
        </hamur-spotlight-group>
        <hamur-spotlight-group class="select-group">
          <hamur-spotlight-group-label class="select-group-label">Actions</hamur-spotlight-group-label>
          <hamur-spotlight-item class="select-item plain" value="Create project">Create project</hamur-spotlight-item>
          <hamur-spotlight-item class="select-item plain" value="Invite teammate">Invite teammate</hamur-spotlight-item>
          <hamur-spotlight-item class="select-item plain" value="Toggle theme">Toggle theme</hamur-spotlight-item>
          <hamur-spotlight-item class="select-item plain" value="Copy link">Copy link</hamur-spotlight-item>
        </hamur-spotlight-group>
      </hamur-spotlight-list>
      <hamur-spotlight-status>
        <div class="combobox-status">7 results</div>
      </hamur-spotlight-status>
      <div class="actions">
        <hamur-spotlight-close>
          <button type="button" class="button">Close</button>
        </hamur-spotlight-close>
      </div>
    </hamur-spotlight-popup>
  </hamur-spotlight-portal>
</hamur-spotlight>

<style>
  hamur-spotlight-popup,
  hamur-spotlight-title,
  hamur-spotlight-description,
  hamur-spotlight-list,
  hamur-spotlight-group,
  hamur-spotlight-group-label,
  hamur-spotlight-item {
    display: block;
  }
</style>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/spotlight')
      const document = webDocument(el)

      // The commands the input filters the list by are a property; the list shows the ones that match.
      document.querySelector('#palette').items = [
        { value: 'Navigation', items: ['Go to Dashboard', 'Go to Projects', 'Go to Settings'] },
        {
          value: 'Actions',
          items: ['Create project', 'Invite teammate', 'Toggle theme', 'Copy link'],
        },
      ]
    })()
  },
})
