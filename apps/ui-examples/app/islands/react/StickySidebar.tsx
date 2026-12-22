import { Sticky } from '@hamur/ui-react/sticky'
import { play } from './_play'

export default function StickySidebarExample() {
  return (
    <div className="sticky-frame" role="region" aria-label="Side column example" tabIndex={0}>
      <Sticky className="sticky-bar" render={<header />} {...play('Sticky')}>
        <strong>Handbook</strong>
      </Sticky>
      <div className="sticky-columns">
        <Sticky
          className="sticky-side"
          stack={false}
          render={<aside aria-label="Chapters" />}
          {...play('Sticky')}
        >
          <a href="#sticky-side-text">Flour</a>
          <a href="#sticky-side-text">Water</a>
          <a href="#sticky-side-text">Salt</a>
          <a href="#sticky-side-text">Starter</a>
          <a href="#sticky-side-text">Mixing</a>
          <a href="#sticky-side-text">Folding</a>
          <a href="#sticky-side-text">Shaping</a>
          <a href="#sticky-side-text">Proofing</a>
          <a href="#sticky-side-text">Scoring</a>
          <a href="#sticky-side-text">Baking</a>
          <a href="#sticky-side-text">Cooling</a>
          <a href="#sticky-side-text">Storing</a>
        </Sticky>
        <div className="sticky-section" id="sticky-side-text">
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
        </div>
      </div>
    </div>
  )
}
