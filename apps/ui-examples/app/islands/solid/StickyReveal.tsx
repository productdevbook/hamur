import { createSignal } from 'solid-js'
import { Sticky } from '@hamur/ui-solid/sticky'
import { play } from './_play'

export default function StickyRevealExample() {
  const [buy, setBuy] = createSignal<HTMLButtonElement | null>(null)
  return (
    <div class="sticky-frame" role="region" aria-label="Add to cart bar example" tabindex="0">
      <div class="sticky-section">
        <h3>Rye loaf</h3>
        <button ref={setBuy} type="button" class="button">Add to cart</button>
        <p class="sticky-text">Orders leave the bakery every morning before seven.</p>
        <p class="sticky-text">Each loaf is baked from a dough that rested overnight.</p>
        <p class="sticky-text">The rye keeps for a week in a paper bag.</p>
        <p class="sticky-text">Sourdough toasts well, even on the third day.</p>
        <p class="sticky-text">Buns are best the day they are made.</p>
        <p class="sticky-text">Flour comes from a mill two towns away.</p>
        <p class="sticky-text">Seeds are roasted before they go into the crumb.</p>
        <p class="sticky-text">A crust that sings as it cools is a good sign.</p>
        <p class="sticky-text">Leftover bread becomes crumbs, never waste.</p>
      </div>
      <Sticky
        class="sticky-bar sticky-cart"
        side="bottom"
        revealTarget={buy()}
        {...play('Sticky')}
      >
        <span>Rye loaf</span>
        <button type="button" class="button">Add to cart</button>
      </Sticky>
    </div>
  )
}
