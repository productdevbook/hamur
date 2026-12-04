import { Component, signal } from "@angular/core"
import { Link, showError } from "@hamur/adapter-angular"
import { createError } from "hamur/app"

@Component({
  selector: "app-bomb",
  template: `@if (armed()) {
      <p>{{ explode() }}</p>
    } @else {
      <button type="button" (click)="armed.set(true)">Explode</button>
    }`,
})
class Bomb {
  readonly armed = signal(false)

  explode(): string {
    throw new Error("Bomb exploded")
  }
}

@Component({
  imports: [Link, Bomb],
  template: `<main>
    <h1>Errors</h1>
    @boundary {
      <app-bomb />
    } @error (let error = $error; let reset = $reset) {
      <div>
        <p>Caught: {{ error.message }}</p>
        <button type="button" (click)="reset()">Reset</button>
      </div>
    }
    <button type="button" (click)="teapot()">Show error</button>
    <nav>
      <a hamurLink="/">Home</a> <a [hamurLink]="missing">Missing page</a>
    </nav>
  </main>`,
})
export default class ErrorsPage {
  readonly missing: string = "/missing"

  teapot(): void {
    showError(createError({ status: 418, message: "Teapot" }))
  }
}
