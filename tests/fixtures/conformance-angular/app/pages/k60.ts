import { Component } from "@angular/core"
import { Link, onBeforeRouteLeave } from "@hamur/adapter-angular"

@Component({
  imports: [Link],
  template: `<main>
    <h1>K60</h1>
    <p data-k60-calls>Guard calls: 0</p>
    <form>
      <textarea name="k60-note"></textarea>
    </form>
    <p><a hamurLink="/about">K60 leave</a></p>
  </main>`,
})
export default class K60 {
  constructor() {
    onBeforeRouteLeave(() => {
      const note = document.querySelector("[data-k60-calls]")
      if (note) note.textContent = `Guard calls: ${Number(note.textContent?.replace(/\D/g, "")) + 1}`
      return false
    })
  }
}
