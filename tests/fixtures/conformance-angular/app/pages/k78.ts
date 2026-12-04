import { Component } from "@angular/core"
import { Form, Link } from "@hamur/adapter-angular"
import { k78SignIn, k78SignOut } from "#server"

@Component({
  imports: [Form, Link],
  template: `<main>
    <h1>K78</h1>
    <p><a hamurLink="/k78-list/page">List page</a></p>
    <p><a hamurLink="/k78-listgo/page">List redirect page</a></p>
    <p><a hamurLink="/k78-route">Route page</a></p>
    <p><a hamurLink="/k78-route401">Route 401 page</a></p>
    <p><a hamurLink="/k78-load">Load page</a></p>
    <p><a hamurLink="/k78-loadgo">Load redirect page</a></p>
    <p><a hamurLink="/k78-chain/a">Chain a</a></p>
    <form [hamurForm]="k78SignIn"><button>Sign in</button></form>
    <form [hamurForm]="k78SignOut"><button>Sign out</button></form>
  </main>`,
})
export default class K78 {
  readonly k78SignIn = k78SignIn
  readonly k78SignOut = k78SignOut
}
