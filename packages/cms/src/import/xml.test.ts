import { expect, test } from "bun:test"
import { xmlEvents } from "./xml.ts"

const fail = (problem: string) => new Error(problem)

async function* chunksOf(text: string, size: number): AsyncGenerator<Uint8Array> {
  const bytes = new TextEncoder().encode(text)
  for (let at = 0; at < bytes.length; at += size) yield bytes.subarray(at, at + size)
}

/** The events of `text` read `size` bytes at a time, each element as `<name>` and `</name>` with the text between. */
async function read(text: string, size = 4096): Promise<string> {
  let out = ""
  for await (const events of xmlEvents(chunksOf(text, size), fail))
    for (const event of events)
      out +=
        event.type === "text"
          ? event.text
          : event.type === "close"
            ? `</${event.name}>`
            : `<${[event.name, ...[...event.attributes].map(([name, value]) => `${name}=${value}`)].join("|")}>`
  return out
}

test("reads elements, attributes, references and CDATA alike however the bytes are cut", async () => {
  const text = `<?xml version="1.0" encoding="utf-8"?><!-- a > b --><a x="1 > 0" y='&quot;'>é &amp; &#233;&#xe9; &other; &
<b/><![CDATA[<i>&amp;</i> ]] ]]></a>`
  const expected = '<a|x=1 > 0|y=">é & éé &other; &\n<b></b><i>&amp;</i> ]] </a>'
  for (const size of [1, 2, 3, 7, 4096]) expect([size, await read(text, size)]).toEqual([size, expected])
})

test("refuses a document type, so no entity is declared, read from elsewhere or expanded", async () => {
  const bomb = '<!DOCTYPE a [<!ENTITY b "bbbb"><!ENTITY c "&b;&b;&b;">]><a>&c;</a>'
  for (const text of [bomb, '<!DOCTYPE a SYSTEM "http://169.254.169.254/x.dtd"><a/>', "<a><!ENTITY b 'c'></a>"])
    for (const size of [1, 4096]) await expect(read(text, size)).rejects.toThrow("has a document type declaration")
})

test("refuses what is cut off, badly nested, too deep or no XML at all", async () => {
  for (const [text, message] of [
    ["<a><b>text", "ends inside <b>; the file is cut off"],
    ["<a><![CDATA[text", "ends inside <a>; the file is cut off"],
    ['<a b="', "ends inside a tag; the file is cut off"],
    ["<a></b>", "</b> ends an element that is not open"],
    ["<a/><b/>", "it has a second root element"],
    ["plain text", "is not an XML file"],
    ["", "is not an XML file"],
    ["<a>".repeat(65), "nests elements deeper than 64"],
    [`<a b="${"c".repeat(70_000)}"/>`, "has a tag longer than 65536 characters"],
    ['<?xml version="1.0" encoding="windows-1252"?><a/>', "is written in windows-1252; save it as UTF-8 first"],
  ] as const)
    await expect(read(text)).rejects.toThrow(message)
})

test("a tag too long is refused wherever the bytes are cut", async () => {
  const text = `<a x="${"c".repeat(65_531)}"/>`
  for (const size of [4096, 100_000])
    await expect(read(text, size)).rejects.toThrow("has a tag longer than 65536 characters")
})

test("leaves out the characters XML forbids, written or referred to", async () => {
  expect(await read("<a>a\u0000b\u001bc&#0;&#27;d&#x9;e</a>")).toBe("<a>abcd\te</a>")
})
