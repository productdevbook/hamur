import { Component } from "@angular/core"
import SetupThrower from "../components/SetupThrower.ts"

@Component({
  imports: [SetupThrower],
  template: `<main>
    <h1>Setup child</h1>
    <setup-thrower />
  </main>`,
})
export default class SetupChild {}
