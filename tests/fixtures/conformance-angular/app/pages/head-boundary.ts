import { Component } from "@angular/core"
import { Link } from "@hamur/adapter-angular"
import HeadThrower from "../components/HeadThrower.ts"

@Component({
  imports: [Link, HeadThrower],
  template: `<main>
    <h1>Head boundary</h1>
    @boundary {
      <head-thrower />
    } @error (let error = $error; let reset = $reset) {
      <p>Caught: {{ error.message }}</p>
    }
    <a hamurLink="/about">About</a>
  </main>`,
})
export default class HeadBoundary {}
