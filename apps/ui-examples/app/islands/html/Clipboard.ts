import { defineIsland } from '@hamur/adapter-html'

export default defineIsland({
  render: () => `<hamur-clipboard class="clipboard" value="npm create vite@latest">
  <hamur-clipboard-value class="clipboard-command"></hamur-clipboard-value>
  <hamur-clipboard-trigger>
    <button type="button" class="button button-square" aria-label="Copy the command">
      <hamur-clipboard-indicator class="clipboard-indicator">
        <svg class="clipboard-icon-copy" width="16" height="16" viewBox="0 0 24 24">
          <rect width="14" height="14" x="8" y="8" rx="2" />
          <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
        </svg>
        <svg class="clipboard-icon-copied" width="16" height="16" viewBox="0 0 24 24">
          <path d="M20 6 9 17l-5-5" />
        </svg>
        <svg class="clipboard-icon-failed" width="16" height="16" viewBox="0 0 24 24">
          <path d="M18 6 6 18M6 6l12 12" />
        </svg>
      </hamur-clipboard-indicator>
    </button>
  </hamur-clipboard-trigger>
</hamur-clipboard>`,
  hydrate() {
    void (async () => {
      await import('@hamur/ui-web/clipboard')
    })()
  },
})
