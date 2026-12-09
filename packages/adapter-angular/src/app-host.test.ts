import { expect, test } from "bun:test"
import { createHead } from "hamur/adapter"
import { pushAppHost } from "./app-host.ts"

const RULE = "hamur-app:not(hamur-island > hamur-app){display:contents}</style>"

test("the app host style is a server tag with the request's nonce, written once however many times it is pushed", () => {
  const head = createHead({ nonce: "n0nce" })
  pushAppHost(head, true)
  pushAppHost(head, true)
  expect(head.render().head).toEqual([`<style nonce="n0nce" data-hamur-head="s">${RULE}`])
})

test("the app host style has no nonce in a document without one, and a client entry is not a server tag", () => {
  const server = createHead()
  pushAppHost(server, true)
  expect(server.render().head).toEqual([`<style data-hamur-head="s">${RULE}`])
  const client = createHead()
  pushAppHost(client, false)
  expect(client.render().head).toEqual([`<style data-hamur-head>${RULE}`])
})
