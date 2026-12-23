import { all, one, pickOne } from "../utils/dom.ts"

const WORDS = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"]

/** What the releases after the reader's version ask, and the list of only the breaking ones. */
export default () => {
  const since = one("[data-since]")
  const versions = all("[data-version]", since)
  const asks = all("[data-asks]")
  const order = all(".sv-rel h3").map((heading) => heading.textContent)
  pickOne(since, (key) => {
    const newer = versions.indexOf(key) + 1
    const asking = asks.filter((ask) => order.indexOf(ask.dataset.asks!) < newer)
    for (const ask of asks) ask.hidden = !asking.includes(ask)
    const say = one("[data-since-say]")
    const bold = document.createElement("b")
    bold.textContent = `${newer} ${newer === 1 ? "release is" : "releases are"} newer than ${key.dataset.version}.`
    say.replaceChildren(
      bold,
      asking.length
        ? ` ${WORDS[asking.length] ?? asking.length} ${asking.length === 1 ? "asks" : "ask"} something of you:`
        : " None of them breaks anything.",
    )
  })
  pickOne(one("[data-only]"), (key) => {
    const breaking = key.dataset.show === "breaking"
    const releases = all(".sv-rel")
    for (const release of releases) release.hidden = breaking && !("brk" in release.dataset)
    const shown = releases.filter((release) => !release.hidden).length
    one("[data-only-say]").textContent = breaking
      ? `${shown} releases ask something of you.`
      : `All ${shown} releases, the newest first.`
  })
}
