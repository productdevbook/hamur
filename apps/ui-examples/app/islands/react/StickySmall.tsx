import { Sticky } from '@hamur/ui-react/sticky'
import { play } from './_play'

export default function StickySmallExample() {
  return (
    <div
      className="sticky-frame sticky-frame-small"
      role="region"
      aria-label="Small height example"
      tabIndex={0}
    >
      <Sticky className="sticky-bar sticky-short" render={<header />} {...play('Sticky')}>
        <strong>Bakery</strong>
      </Sticky>
      <Sticky className="sticky-notice" {...play('Sticky')}>
        We close early this week. Orders placed after noon are baked the next morning, and the counter opens at eight on Saturday. Ring the bell at the side door for pickups.
      </Sticky>
      <div className="sticky-section">
        <p className="sticky-text">Orders leave the bakery every morning before seven.</p>
        <p className="sticky-text">Each loaf is baked from a dough that rested overnight.</p>
        <p className="sticky-text">The rye keeps for a week in a paper bag.</p>
        <p className="sticky-text">Sourdough toasts well, even on the third day.</p>
        <p className="sticky-text">Buns are best the day they are made.</p>
        <p className="sticky-text">Flour comes from a mill two towns away.</p>
        <p className="sticky-text">Seeds are roasted before they go into the crumb.</p>
        <p className="sticky-text">A crust that sings as it cools is a good sign.</p>
      </div>
    </div>
  )
}
