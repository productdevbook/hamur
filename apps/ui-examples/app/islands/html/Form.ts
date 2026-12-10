import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<hamur-form id="signup">
  <form class="stack">
    <hamur-field name="username" class="field">
      <hamur-field-label><label>Username</label></hamur-field-label>
      <hamur-input><input class="input" required minlength="3" /></hamur-input>
      <hamur-field-error class="error"></hamur-field-error>
    </hamur-field>
    <hamur-field name="terms" class="field">
      <hamur-field-label>
        <label class="row">
          <hamur-switch class="switch" required>
            <hamur-switch-thumb class="thumb"></hamur-switch-thumb>
          </hamur-switch>
          Accept the terms
        </label>
      </hamur-field-label>
      <hamur-field-error class="error"></hamur-field-error>
    </hamur-field>
    <div class="row">
      <button class="button" type="submit">Sign up</button>
    </div>
    <output class="output" id="result"></output>
  </form>
</hamur-form>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/form')
      await import('@hamur/ui-web/field')
      await import('@hamur/ui-web/input')
      await import('@hamur/ui-web/switch')
      const document = webDocument(el)

      document.querySelector('#signup').onFormSubmit = (values: unknown) => {
        document.querySelector('#result').textContent = JSON.stringify(values)
      }
    })()
  },
})
