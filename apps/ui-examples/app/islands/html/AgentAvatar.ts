import { defineIsland } from '@hamur/adapter-html'

export default defineIsland({
  render: () => `<div class="agent-avatar-card">
  <hamur-agent-avatar class="agent-avatar" state="thinking" name="Researcher">
    <hamur-agent-avatar-face class="agent-avatar-face"></hamur-agent-avatar-face>
  </hamur-agent-avatar>
  <p class="muted agent-avatar-name">Researcher · thinking</p>
</div>`,
  hydrate() {
    void (async () => {
      await import('@hamur/ui-web/agent-avatar')
    })()
  },
})
