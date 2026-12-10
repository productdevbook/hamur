import { defineIsland } from '@hamur/adapter-html'

export default defineIsland({
  render: () => `<hamur-scroll-area class="scroll-area">
  <hamur-scroll-area-viewport class="scroll-viewport">
    <hamur-scroll-area-content class="scroll-content">
      <p>
        Vernacular architecture is building done outside any academic tradition, and without
        professional guidance.
      </p>
      <p>
        It is not a particular movement or style, but a broad category of building types, methods of
        construction and places, both historical and extant.
      </p>
      <p>
        It usually serves immediate, local needs, is constrained by the materials of its region and
        reflects local traditions and practices.
      </p>
      <p>
        More recently it has been examined by designers and the building industry in an effort to be
        more energy conscious.
      </p>
    </hamur-scroll-area-content>
  </hamur-scroll-area-viewport>
  <hamur-scroll-area-scrollbar class="scrollbar">
    <hamur-scroll-area-thumb class="scroll-thumb"></hamur-scroll-area-thumb>
  </hamur-scroll-area-scrollbar>
</hamur-scroll-area>

<style>
  hamur-scroll-area,
  hamur-scroll-area-viewport,
  hamur-scroll-area-content,
  hamur-scroll-area-scrollbar,
  hamur-scroll-area-thumb {
    display: block;
  }
</style>`,
  hydrate() {
    void (async () => {
      await import('@hamur/ui-web/scroll-area')
    })()
  },
})
