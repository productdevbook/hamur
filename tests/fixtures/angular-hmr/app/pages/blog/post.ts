import { Component } from "@angular/core"
import { Counter } from "../../components/counter"

@Component({
  imports: [Counter],
  template: `<main>
    <h1>Post</h1>
    <app-counter />
  </main>`,
})
export default class Post {}
