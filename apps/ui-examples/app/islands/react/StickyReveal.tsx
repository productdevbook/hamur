import { useState } from 'react'
import { Sticky } from '@hamur/ui-react/sticky'
import { play } from './_play'

export default function StickyRevealExample() {
  const [buy, setBuy] = useState<HTMLButtonElement | null>(null)
  return (
    <div className="sticky-frame" role="region" aria-label="Add to cart bar example" tabIndex={0}>
      <div className="sticky-section">
        <h3>Rye loaf</h3>
        <button ref={setBuy} type="button" className="button">Add to cart</button>
        <p className="sticky-text">Orders leave the bakery every morning before seven.</p>
        <p className="sticky-text">Each loaf is baked from a dough that rested overnight.</p>
        <p className="sticky-text">The rye keeps for a week in a paper bag.</p>
        <p className="sticky-text">Sourdough toasts well, even on the third day.</p>
        <p className="sticky-text">Buns are best the day they are made.</p>
        <p className="sticky-text">Flour comes from a mill two towns away.</p>
        <p className="sticky-text">Seeds are roasted before they go into the crumb.</p>
        <p className="sticky-text">A crust that sings as it cools is a good sign.</p>
        <p className="sticky-text">Leftover bread becomes crumbs, never waste.</p>
      </div>
      <Sticky
        className="sticky-bar sticky-cart"
        side="bottom"
        revealTarget={buy}
        {...play('Sticky')}
      >
        <span>Rye loaf</span>
        <button type="button" className="button">Add to cart</button>
      </Sticky>
    </div>
  )
}
