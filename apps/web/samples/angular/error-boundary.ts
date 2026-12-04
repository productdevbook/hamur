import { Component } from "@angular/core"

@Component({ selector: "app-report", template: `<p>{{ total() }}</p>` })
class Report {
  total(): number {
    throw new Error("The report failed")
  }
}

@Component({
  imports: [Report],
  template: `<main>
    @boundary {
      <app-report />
    } @error (let error = $error; let reset = $reset) {
      <p>{{ error.message }}</p>
      <button type="button" (click)="reset()">Try again</button>
    }
  </main>`,
})
export default class Dashboard {}
