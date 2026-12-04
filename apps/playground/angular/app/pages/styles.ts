import { Component, ViewEncapsulation } from "@angular/core"

@Component({
  encapsulation: ViewEncapsulation.None,
  template: `<main class="css-demo">
    <h1>Styles</h1>
    <p class="note">This rule is CSS variables and nesting, bundled by Bun.</p>
  </main>`,
  styles: [
    `
      :root {
        --accent: rebeccapurple;
      }

      .css-demo {
        color: var(--accent);

        .note {
          border: 1px solid var(--accent);
          padding: 0.5rem;
        }
      }
    `,
  ],
})
export default class Styles {}
