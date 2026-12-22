import { createSignal } from 'solid-js'
import { Sticky } from '@hamur/ui-solid/sticky'
import { play } from './_play'

export default function StickyBackToTopExample() {
  const [start, setStart] = createSignal<HTMLDivElement | null>(null)
  return (
    <div class="sticky-frame" role="region" aria-label="Back to top link example" tabindex="0">
      <div class="sticky-page">
        <div ref={setStart} class="sticky-sentinel" aria-hidden="true" />
        <div class="sticky-section">
          <h3 id="sticky-top-title" tabindex="-1">Baking journal</h3>
          <a href="#sticky-top-title">Latest entry</a>
          <p class="sticky-text">Orders leave the bakery every morning before seven.</p>
          <p class="sticky-text">Each loaf is baked from a dough that rested overnight.</p>
          <p class="sticky-text">The rye keeps for a week in a paper bag.</p>
          <p class="sticky-text">Sourdough toasts well, even on the third day.</p>
          <p class="sticky-text">Buns are best the day they are made.</p>
          <p class="sticky-text">Flour comes from a mill two towns away.</p>
          <p class="sticky-text">Seeds are roasted before they go into the crumb.</p>
          <p class="sticky-text">A crust that sings as it cools is a good sign.</p>
          <p class="sticky-text">Leftover bread becomes crumbs, never waste.</p>
          <p class="sticky-text">The oven is warmest just after the first batch.</p>
          <p class="sticky-text">Orders leave the bakery every morning before seven.</p>
          <p class="sticky-text">Each loaf is baked from a dough that rested overnight.</p>
          <p class="sticky-text">The rye keeps for a week in a paper bag.</p>
          <p class="sticky-text">Sourdough toasts well, even on the third day.</p>
        </div>
        <Sticky
          class="sticky-top"
          side="bottom"
          stack={false}
          revealTarget={start()}
          render={(props) => <a {...props} href="#sticky-top-title" />}
          {...play('Sticky')}
        >
          Back to top
        </Sticky>
      </div>
    </div>
  )
}
