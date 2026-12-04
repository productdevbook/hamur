import { Component } from "@angular/core"
import { Link, injectHead } from "@hamur/adapter-angular"

@Component({
  imports: [Link],
  template: `<main>
    <h1>Events</h1>
    <p><a hamurLink="/about">Events away</a></p>
  </main>`,
})
export default class Navevents {
  constructor() {
    injectHead({
      script: [
        {
          innerHTML:
            'if(!window.__navEvents){window.__navEvents=[];document.addEventListener("hamur:afternavigate",function(e){window.__navEvents.push(e.detail.type)})}',
        },
      ],
    })
  }
}
