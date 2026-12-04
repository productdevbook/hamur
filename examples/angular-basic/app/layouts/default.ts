import { Component } from "@angular/core"
import { Link, Outlet, injectHead } from "@hamur/adapter-angular"

@Component({
  imports: [Link, Outlet],
  template: `<div>
    <header>
      <nav><a hamurLink="/">Home</a> <a hamurLink="/about">About</a> <a hamurLink="/blog/hello">Blog</a></nav>
    </header>
    <hamur-outlet />
  </div>`,
})
export default class DefaultLayout {
  constructor() {
    injectHead({ htmlAttrs: { lang: "en" } })
  }
}
