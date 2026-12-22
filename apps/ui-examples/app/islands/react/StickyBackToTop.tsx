import { useState } from 'react'
import { Sticky } from '@hamur/ui-react/sticky'
import { play } from './_play'

export default function StickyBackToTopExample() {
  const [start, setStart] = useState<HTMLDivElement | null>(null)
  return (
    <div
      className="sticky-frame"
      role="region"
      aria-label="Back to top link example"
      tabIndex={0}
    >
      <div className="sticky-page">
        <div ref={setStart} className="sticky-sentinel" aria-hidden="true" />
        <div className="sticky-section">
          <h3 id="sticky-top-title" tabIndex={-1}>Baking journal</h3>
          <a href="#sticky-top-title">Latest entry</a>
          <p className="sticky-text">Orders leave the bakery every morning before seven.</p>
          <p className="sticky-text">Each loaf is baked from a dough that rested overnight.</p>
          <p className="sticky-text">The rye keeps for a week in a paper bag.</p>
          <p className="sticky-text">Sourdough toasts well, even on the third day.</p>
          <p className="sticky-text">Buns are best the day they are made.</p>
          <p className="sticky-text">Flour comes from a mill two towns away.</p>
          <p className="sticky-text">Seeds are roasted before they go into the crumb.</p>
          <p className="sticky-text">A crust that sings as it cools is a good sign.</p>
          <p className="sticky-text">Leftover bread becomes crumbs, never waste.</p>
          <p className="sticky-text">The oven is warmest just after the first batch.</p>
          <p className="sticky-text">Orders leave the bakery every morning before seven.</p>
          <p className="sticky-text">Each loaf is baked from a dough that rested overnight.</p>
          <p className="sticky-text">The rye keeps for a week in a paper bag.</p>
          <p className="sticky-text">Sourdough toasts well, even on the third day.</p>
        </div>
        <Sticky
          className="sticky-top"
          side="bottom"
          stack={false}
          revealTarget={start}
          render={<a href="#sticky-top-title" />}
          {...play('Sticky')}
        >
          Back to top
        </Sticky>
      </div>
    </div>
  )
}
