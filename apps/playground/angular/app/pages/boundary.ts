import { Component } from "@angular/core"
import { Link } from "@hamur/adapter-angular"

@Component({
  selector: "app-thrower",
  template: `<p>{{ explode() }}</p>`,
})
class Thrower {
  explode(): string {
    throw new Error("Thrown during render")
  }
}

@Component({
  imports: [Link, Thrower],
  template: `<main>
    <h1>Boundary</h1>
    @boundary {
      <app-thrower />
    } @error (let error = $error) {
      <p>Caught: {{ error.message }}</p>
    }
    <nav>
      <a hamurLink="/">Home</a>
    </nav>
  </main>`,
})
export default class BoundaryPage {}
