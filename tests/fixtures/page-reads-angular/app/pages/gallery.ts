import { Component } from "@angular/core"
import { Link, Outlet } from "@hamur/adapter-angular"

export const meta = { layout: false }

@Component({
  imports: [Link, Outlet],
  template: `<main>
    <h1>Gallery</h1>
    <a hamurLink="/picture/one">Open picture</a>
    <hamur-outlet name="modal" />
  </main>`,
})
export default class Gallery {}
