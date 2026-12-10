import { defineIsland } from '@hamur/adapter-html'

export default defineIsland({
  render: () => `<hamur-timer class="timer" duration="1500000">
  <hamur-timer-label class="timer-label">Focus session</hamur-timer-label>
  <hamur-timer-value class="timer-value"></hamur-timer-value>
  <div class="timer-bar"></div>
  <div class="timer-controls">
    <hamur-timer-trigger action="toggle"
      ><button type="button" class="button button-square timer-toggle">
        <svg class="timer-icon-play" width="16" height="16" viewBox="0 0 24 24">
          <polygon points="6 3 20 12 6 21 6 3" />
        </svg>
        <svg class="timer-icon-pause" width="16" height="16" viewBox="0 0 24 24">
          <rect width="4" height="16" x="14" y="4" rx="1" />
          <rect width="4" height="16" x="6" y="4" rx="1" />
        </svg></button
    ></hamur-timer-trigger>
    <hamur-timer-trigger action="reset"
      ><button type="button" class="button button-square timer-reset">
        <svg width="16" height="16" viewBox="0 0 24 24">
          <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
          <path d="M3 3v5h5" />
        </svg></button
    ></hamur-timer-trigger>
  </div>
</hamur-timer>

<style>
  hamur-timer,
  hamur-timer-value {
    display: block;
  }
</style>`,
  hydrate() {
    void (async () => {
      await import('@hamur/ui-web/timer')
    })()
  },
})
