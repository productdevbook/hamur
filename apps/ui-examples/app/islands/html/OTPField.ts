import { defineIsland } from '@hamur/adapter-html'
import { webDocument } from '../../web-document'

export default defineIsland({
  render: () => `<div class="stack">
  <label for="otp-code">Verification code</label>
  <hamur-otp-field class="otp" id="otp-code" length="6">
    <hamur-otp-field-slot><input class="input otp-input" /></hamur-otp-field-slot>
    <hamur-otp-field-slot>
      <input class="input otp-input" aria-label="Character 2 of 6" />
    </hamur-otp-field-slot>
    <hamur-otp-field-slot>
      <input class="input otp-input" aria-label="Character 3 of 6" />
    </hamur-otp-field-slot>
    <hamur-separator class="otp-separator"></hamur-separator>
    <hamur-otp-field-slot>
      <input class="input otp-input" aria-label="Character 4 of 6" />
    </hamur-otp-field-slot>
    <hamur-otp-field-slot>
      <input class="input otp-input" aria-label="Character 5 of 6" />
    </hamur-otp-field-slot>
    <hamur-otp-field-slot>
      <input class="input otp-input" aria-label="Character 6 of 6" />
    </hamur-otp-field-slot>
  </hamur-otp-field>
  <p class="muted" id="state">0 of 6 digits</p>
</div>

<style>
  hamur-separator {
    display: block;
  }
</style>`,
  hydrate(el) {
    void (async () => {
      await import('@hamur/ui-web/otp-field')
      await import('@hamur/ui-web/separator')
      const document = webDocument(el)

      const code = document.querySelector('#otp-code')
      const state = document.querySelector('#state')
      code.addEventListener('valuechange', (event) => {
        state.textContent = `${event.detail.value.length} of 6 digits`
      })
      // The completion is a property, as an option that is a function.
      code.onValueComplete = (value: string) => {
        state.textContent = `Code entered: ${value}`
      }
    })()
  },
})
