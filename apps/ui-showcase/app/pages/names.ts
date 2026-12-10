import { island, useHead } from '@hamur/adapter-html'
import Names from '#app/islands/react/Names'
import '../names.css'

/** Name it: suggest and vote on the board. */
export default function NamesPage(): string {
  useHead({ title: 'Name it: suggest and vote' })
  return `<header class="names-header"><a href="/">Examples</a><a href="/names" aria-current="page">Name it</a><a href="https://github.com/productdevbook/hamur" rel="noreferrer">GitHub</a></header><main>${island(Names, {}, { on: 'load' })}</main>`
}
