import { defineIsland } from '@hamur/adapter-html'

export default defineIsland({
  render: () => `<div>
  <h3 id="marquee-partners" class="marquee-heading">Partners</h3>
  <hamur-marquee class="marquee" aria-labelledby="marquee-partners" style="width: 340px; max-width: 100%">
    <hamur-marquee-play-control>
      <button type="button" class="button button-square marquee-control">
        <svg class="marquee-icon-pause" width="16" height="16" viewBox="0 0 24 24">
          <rect width="4" height="16" x="14" y="4" rx="1" />
          <rect width="4" height="16" x="6" y="4" rx="1" />
        </svg>
        <svg class="marquee-icon-play" width="16" height="16" viewBox="0 0 24 24">
          <polygon points="6 3 20 12 6 21 6 3" />
        </svg>
      </button>
    </hamur-marquee-play-control>
    <hamur-marquee-viewport class="marquee-viewport">
      <hamur-marquee-content class="marquee-content" role="list">
        <span role="listitem"><a class="marquee-logo" href="#orbit">Orbit</a></span>
        <span role="listitem"><a class="marquee-logo" href="#lumen">Lumen</a></span>
        <span role="listitem"><a class="marquee-logo" href="#cobalt">Cobalt</a></span>
        <span role="listitem"><a class="marquee-logo" href="#nimbus">Nimbus</a></span>
        <span role="listitem"><a class="marquee-logo" href="#quartz">Quartz</a></span>
        <span role="listitem"><a class="marquee-logo" href="#vertex">Vertex</a></span>
      </hamur-marquee-content>
    </hamur-marquee-viewport>
  </hamur-marquee>
</div>

<style>
  hamur-marquee,
  hamur-marquee-viewport {
    display: block;
  }
</style>`,
  hydrate() {
    void (async () => {
      await import('@hamur/ui-web/marquee')
    })()
  },
})
