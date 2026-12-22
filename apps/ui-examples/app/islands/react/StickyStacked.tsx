import { Sticky } from '@hamur/ui-react/sticky'
import { play } from './_play'

export default function StickyStackedExample() {
  return (
    <div
      className="sticky-frame"
      role="region"
      aria-label="Stacked banner and header example"
      tabIndex={0}
    >
      <Sticky className="sticky-bar sticky-banner" {...play('Sticky')}>
        Closed on Monday for the holiday.
      </Sticky>
      <Sticky className="sticky-bar" render={<header />} {...play('Sticky')}>
        <strong>Bakery</strong>
        <nav className="sticky-nav" aria-label="Example shop">
          <a href="#sticky-stacked-bread">Bread</a>
          <a href="#sticky-stacked-buns">Buns</a>
        </nav>
      </Sticky>
      <section className="sticky-section" aria-labelledby="sticky-stacked-bread">
        <h3 id="sticky-stacked-bread">Bread</h3>
        <p className="sticky-text">Orders leave the bakery every morning before seven.</p>
        <p className="sticky-text">Each loaf is baked from a dough that rested overnight.</p>
        <p className="sticky-text">The rye keeps for a week in a paper bag.</p>
        <p className="sticky-text">Sourdough toasts well, even on the third day.</p>
        <p className="sticky-text">Buns are best the day they are made.</p>
        <p className="sticky-text">Flour comes from a mill two towns away.</p>
      </section>
      <section className="sticky-section" aria-labelledby="sticky-stacked-buns">
        <h3 id="sticky-stacked-buns">Buns</h3>
        <p className="sticky-text">Buns are best the day they are made.</p>
        <p className="sticky-text">Flour comes from a mill two towns away.</p>
        <p className="sticky-text">Seeds are roasted before they go into the crumb.</p>
        <p className="sticky-text">A crust that sings as it cools is a good sign.</p>
        <p className="sticky-text">Leftover bread becomes crumbs, never waste.</p>
        <p className="sticky-text">The oven is warmest just after the first batch.</p>
      </section>
    </div>
  )
}
