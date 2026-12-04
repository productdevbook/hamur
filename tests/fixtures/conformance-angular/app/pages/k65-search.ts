import { Component } from "@angular/core"
import { injectRouter } from "@hamur/adapter-angular"

@Component({
  template: `<main>
    <h1>K65 search</h1>
    <input id="k65-q" (input)="search($event)" />
  </main>`,
})
export default class K65Search {
  private readonly router = injectRouter()

  search(event: Event): void {
    void this.router.navigate(`/k65-search?q=${(event.target as HTMLInputElement).value}`, { replace: true })
  }
}
