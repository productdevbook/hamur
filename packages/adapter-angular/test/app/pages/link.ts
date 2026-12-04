import { Component } from "@angular/core"
import { Link } from "../../../src/index.ts"

@Component({
  imports: [Link],
  template: `<main>
    <a hamurLink="/about" id="plain">About</a>
    <a hamurLink="/" id="home">Home</a>
    <a
      hamurLink="/about"
      id="options"
      replace
      [prefetch]="false"
      activeClass="on"
      exactActiveClass="exact"
      pendingClass="busy"
      prefetchedClass="seen"
      [prefetchDelay]="200"
      [scroll]="false"
      keepFocus
      >Options</a
    >
    <a hamurLink="/about" id="given" rel="nofollow" aria-current="step">Given</a>
    <a hamurLink="https://example.test/x" id="away" target="_blank">Away</a>
    <a hamurLink="/files/a.pdf" id="external" external>External</a>
    <a hamurLink="/posts" id="query" [query]="next">Query</a>
    <a hamurLink="/about" id="until" prefetchOn="visibility">Visible</a>
  </main>`,
})
export default class LinkPage {
  readonly next = (prev: { page?: number }) => ({ ...prev, page: (prev.page ?? 1) + 1 })
}
