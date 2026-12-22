import { Sticky } from '@hamur/ui-react/sticky'
import { play } from './_play'

export default function StickyExample() {
  return (
    <div className="sticky-frame" role="region" aria-label="Sticky header example" tabIndex={0}>
      <p className="sticky-intro">Scroll this frame: the header takes a shadow once it is stuck.</p>
      <Sticky className="sticky-bar" render={<header />} {...play('Sticky')}>
        <strong>Bakery</strong>
        <nav className="sticky-nav" aria-label="Example site">
          <a href="#sticky-hero-today">Today</a>
          <a href="#sticky-hero-visit">Visit</a>
        </nav>
      </Sticky>
      <section className="sticky-section" aria-labelledby="sticky-hero-today">
        <h3 id="sticky-hero-today">Today</h3>
        <p className="sticky-text">Orders leave the bakery every morning before seven.</p>
        <p className="sticky-text">Each loaf is baked from a dough that rested overnight.</p>
        <p className="sticky-text">The rye keeps for a week in a paper bag.</p>
        <p className="sticky-text">Sourdough toasts well, even on the third day.</p>
        <p className="sticky-text">Buns are best the day they are made.</p>
        <a href="#sticky-hero-visit">Plan a visit</a>
      </section>
      <section className="sticky-section" aria-labelledby="sticky-hero-visit">
        <h3 id="sticky-hero-visit">Visit</h3>
        <p className="sticky-text">Flour comes from a mill two towns away.</p>
        <p className="sticky-text">Seeds are roasted before they go into the crumb.</p>
        <p className="sticky-text">A crust that sings as it cools is a good sign.</p>
        <p className="sticky-text">Leftover bread becomes crumbs, never waste.</p>
        <p className="sticky-text">The oven is warmest just after the first batch.</p>
        <p className="sticky-text">Orders leave the bakery every morning before seven.</p>
      </section>
    </div>
  )
}
