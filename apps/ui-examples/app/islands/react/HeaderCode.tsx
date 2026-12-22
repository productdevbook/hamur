import { Header } from '@hamur/ui-react/header'
import { play } from './_play'

export default function HeaderCodeExample() {
  return (
    <div className="header-frame" role="region" aria-label="Code host header example" tabIndex={0}>
      <Header.Root className="header-root" {...play('Root')}>
        <Header.Row className="header-row header-bar" scrollPolicy="hide" {...play('Row')}>
          <strong>bakery / recipes</strong>
          <div className="header-search" role="search">
            <input
              type="search"
              className="header-input"
              aria-label="Search this repository"
              placeholder="Search this repository"
            />
          </div>
          <a href="#header-code-1">Notifications</a>
        </Header.Row>
        <Header.Row className="header-row header-bar" {...play('Row')}>
          <nav className="header-nav" aria-label="Repository">
            <a href="#header-code-1" aria-current="page">
              Code
            </a>
            <a href="#header-code-2">Issues</a>
            <a href="#header-code-3">Reviews</a>
            <a href="#header-code-4">Releases</a>
          </nav>
        </Header.Row>
      </Header.Root>
      <section className="header-section" aria-labelledby="header-code-1">
        <h3 id="header-code-1">Code</h3>
        <p className="header-text">Heat the oven before the dough is shaped.</p>
        <p className="header-text">The clock starts once the door is shut.</p>
        <p className="header-text">A failed bake keeps its log for ten days.</p>
        <p className="header-text">Every change to a recipe needs one review.</p>
      </section>
      <section className="header-section" aria-labelledby="header-code-2">
        <h3 id="header-code-2">Issues</h3>
        <p className="header-text">The main branch is baked each night.</p>
        <p className="header-text">Tags mark the recipes the shop sells.</p>
        <p className="header-text">An issue can point at a line of a recipe.</p>
        <p className="header-text">Releases are printed and pinned to the wall.</p>
      </section>
      <section className="header-section" aria-labelledby="header-code-3">
        <h3 id="header-code-3">Reviews</h3>
        <p className="header-text">Heat the oven before the dough is shaped.</p>
        <p className="header-text">The clock starts once the door is shut.</p>
        <p className="header-text">A failed bake keeps its log for ten days.</p>
        <p className="header-text">Every change to a recipe needs one review.</p>
      </section>
      <section className="header-section" aria-labelledby="header-code-4">
        <h3 id="header-code-4">Releases</h3>
        <p className="header-text">The main branch is baked each night.</p>
        <p className="header-text">Tags mark the recipes the shop sells.</p>
        <p className="header-text">An issue can point at a line of a recipe.</p>
        <p className="header-text">Releases are printed and pinned to the wall.</p>
      </section>
    </div>
  )
}
