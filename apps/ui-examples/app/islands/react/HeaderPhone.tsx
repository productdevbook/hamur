import { useState } from 'react'
import { Drawer } from '@hamur/ui-react/drawer'
import { Header } from '@hamur/ui-react/header'
import { play } from './_play'

export default function HeaderPhoneExample() {
  const [open, setOpen] = useState(false)
  return (
    <div
      className="header-frame header-frame-phone"
      role="region"
      aria-label="Phone header example"
      tabIndex={0}
    >
      <Header.Root className="header-root" {...play('Root')}>
        <Header.Row className="header-row header-bar" {...play('Row')}>
          <Drawer.Root swipeDirection="left" open={open} onOpenChange={setOpen}>
            <Drawer.Trigger className="header-button header-narrow">Menu</Drawer.Trigger>
            <Drawer.Portal>
              <Drawer.Backdrop className="header-backdrop" />
              <Drawer.Viewport className="header-drawer-viewport">
                <Drawer.Popup className="header-drawer">
                  <Drawer.Content>
                    <Drawer.Title className="header-drawer-title">Menu</Drawer.Title>
                    <nav className="header-drawer-nav" aria-label="Departments">
                      <a href="#header-phone-1" onClick={() => setOpen(false)}>
                        Bread
                      </a>
                      <a href="#header-phone-2" onClick={() => setOpen(false)}>
                        Pastry
                      </a>
                      <a href="#header-phone-3" onClick={() => setOpen(false)}>
                        Cakes
                      </a>
                      <a href="#header-phone-4" onClick={() => setOpen(false)}>
                        Coffee
                      </a>
                    </nav>
                    <Drawer.Close className="header-button">Close</Drawer.Close>
                  </Drawer.Content>
                </Drawer.Popup>
              </Drawer.Viewport>
            </Drawer.Portal>
          </Drawer.Root>
          <strong>Bakery</strong>
          <nav className="header-nav header-wide" aria-label="Departments">
            <a href="#header-phone-1">Bread</a>
            <a href="#header-phone-2">Pastry</a>
            <a href="#header-phone-3">Cakes</a>
            <a href="#header-phone-4">Coffee</a>
          </nav>
          <a className="header-end" href="#header-phone-1">
            Basket (2)
          </a>
        </Header.Row>
        <Header.Row className="header-row header-bar" scrollPolicy="hide" {...play('Row')}>
          <div className="header-search" role="search">
            <input
              type="search"
              className="header-input"
              aria-label="Search the shop"
              placeholder="Search the shop"
            />
          </div>
        </Header.Row>
      </Header.Root>
      <section className="header-section" aria-labelledby="header-phone-1">
        <h3 id="header-phone-1">Bread</h3>
        <p className="header-text">Orders leave the bakery every morning before seven.</p>
        <p className="header-text">Each loaf is baked from a dough that rested overnight.</p>
        <p className="header-text">The rye keeps for a week in a paper bag.</p>
        <p className="header-text">Sourdough toasts well, even on the third day.</p>
      </section>
      <section className="header-section" aria-labelledby="header-phone-2">
        <h3 id="header-phone-2">Pastry</h3>
        <p className="header-text">Buns are best the day they are made.</p>
        <p className="header-text">Flour comes from a mill two towns away.</p>
        <p className="header-text">Seeds are roasted before they go into the crumb.</p>
        <p className="header-text">A crust that sings as it cools is a good sign.</p>
      </section>
      <section className="header-section" aria-labelledby="header-phone-3">
        <h3 id="header-phone-3">Cakes</h3>
        <p className="header-text">Orders leave the bakery every morning before seven.</p>
        <p className="header-text">Each loaf is baked from a dough that rested overnight.</p>
        <p className="header-text">The rye keeps for a week in a paper bag.</p>
        <p className="header-text">Sourdough toasts well, even on the third day.</p>
      </section>
      <section className="header-section" aria-labelledby="header-phone-4">
        <h3 id="header-phone-4">Coffee</h3>
        <p className="header-text">Buns are best the day they are made.</p>
        <p className="header-text">Flour comes from a mill two towns away.</p>
        <p className="header-text">Seeds are roasted before they go into the crumb.</p>
        <p className="header-text">A crust that sings as it cools is a good sign.</p>
      </section>
    </div>
  )
}
