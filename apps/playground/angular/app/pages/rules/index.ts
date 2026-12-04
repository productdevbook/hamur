import { Component } from "@angular/core"

@Component({
  template: `<main>
    <h1>Route rules</h1>
    <p><a href="/rules/old">/rules/old</a> is a redirect rule in hamur.config.ts that sends you back here.</p>
    <p><a href="/rules/cached">/rules/cached</a> carries a response header and a stale-while-revalidate rule.</p>
  </main>`,
})
export default class Rules {}
