import { defineIsland } from '@hamur/adapter-html'

export default defineIsland({
  render: () => `<hamur-field name="password" class="field">
  <hamur-field-label><label for="password">Password</label></hamur-field-label>
  <hamur-password-input class="password-input">
    <hamur-password-input-input>
      <input id="password" class="input password-input-input" />
    </hamur-password-input-input>
    <hamur-password-input-toggle class="password-input-toggle">
      <button type="button">
        <hamur-password-input-indicator class="password-input-indicator">
          <svg
            class="password-input-icon password-input-eye"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            stroke-width="1.5"
          >
            <path d="M1.5 8s2.5-4.5 6.5-4.5S14.5 8 14.5 8s-2.5 4.5-6.5 4.5S1.5 8 1.5 8Z" />
            <circle cx="8" cy="8" r="2" />
          </svg>
          <svg
            class="password-input-icon password-input-eye-off"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            stroke-width="1.5"
          >
            <path d="M1.5 8s2.5-4.5 6.5-4.5S14.5 8 14.5 8s-2.5 4.5-6.5 4.5S1.5 8 1.5 8Z" />
            <circle cx="8" cy="8" r="2" />
            <path d="m2.5 2.5 11 11" />
          </svg>
        </hamur-password-input-indicator>
      </button>
    </hamur-password-input-toggle>
  </hamur-password-input>
  <hamur-field-description class="muted"
    >The eye shows the password as text, and hides it again.</hamur-field-description
  >
</hamur-field>`,
  hydrate() {
    void (async () => {
      await import('@hamur/ui-web/field')
      await import('@hamur/ui-web/password-input')
    })()
  },
})
