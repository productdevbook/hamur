import { Component } from "@angular/core"
import { Link } from "@hamur/adapter-angular"

@Component({
  imports: [Link],
  template: `<main>
    <h1>K77 nav</h1>
    <p><a hamurLink="/k77">K77 go</a></p>
    <p><a hamurLink="/k77/child">K77 child go</a></p>
    <p><a hamurLink="/k77-missing">K77 missing go</a></p>
    <p><a hamurLink="/k77-away">K77 away go</a></p>
    <p><a hamurLink="/k77-signal?wait=1">K77 signal go</a></p>
    <p><a hamurLink="/about">About</a></p>
  </main>`,
})
export default class K77Nav {}
