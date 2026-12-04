import { Component, ViewEncapsulation } from "@angular/core"

@Component({
  encapsulation: ViewEncapsulation.None,
  styleUrl: "./fonts.css",
  template: `<main>
    <h1>Fonts</h1>
    <p class="brand-font">This text uses the self-hosted Brand font.</p>
  </main>`,
})
export default class Fonts {}
