import { Component } from "@angular/core"
import { injectHead } from "@hamur/adapter-angular"
import MyButtonLink from "../components/MyButtonLink.ts"

@Component({
  imports: [MyButtonLink],
  template: `<main>
    <h1>Use link</h1>
    <my-button-link to="/use-link" label="Self" />
    <my-button-link to="/about" label="Away" />
  </main>`,
})
export default class UseLink {
  constructor() {
    injectHead({ title: "Use link", titleTemplate: "%s · Conformance" })
  }
}
