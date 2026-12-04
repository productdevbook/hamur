import { expect, test } from "bun:test"
import { injectBefore } from "./inject-before.ts"

async function through(chunks: string[], marker: string, html: string): Promise<{ text: string; chunks: number }> {
  const encoder = new TextEncoder()
  const source = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk))
      controller.close()
    },
  })
  const reader = source.pipeThrough(injectBefore(marker, html)).getReader()
  const decoder = new TextDecoder()
  let text = ""
  let count = 0
  for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
    count++
    text += decoder.decode(chunk.value, { stream: true })
  }
  return { text: text + decoder.decode(), chunks: count }
}

test("injectBefore writes the html before a marker split across chunks, once", async () => {
  expect(
    (await through(["<head><title>t</title></he", "a", "d><body>x</head>"], "</head>", '<meta name="x">')).text,
  ).toBe('<head><title>t</title><meta name="x"></head><body>x</head>')
})

test("injectBefore keeps a multi-byte character split across chunks and finds a marker after it", async () => {
  const bytes = new TextEncoder().encode("é</he")
  const source = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(bytes.subarray(0, 1))
      controller.enqueue(bytes.subarray(1))
      controller.enqueue(new TextEncoder().encode("ad>😀"))
      controller.close()
    },
  })
  const text = await new Response(source.pipeThrough(injectBefore("</head>", "<i>ç</i>"))).text()
  expect(text).toBe("é<i>ç</i></head>😀")
})

test("injectBefore passes a stream without the marker through unchanged, the held start of a marker included", async () => {
  expect((await through(["<p>a</p>", "<p>b</p></he"], "</head>", "<meta>")).text).toBe("<p>a</p><p>b</p></he")
})

test("injectBefore sends what cannot start the marker at once and every chunk after the marker as it comes", async () => {
  const { text, chunks } = await through(["<p>x</p></head>", "<b>1</b>", "<b>2</b>"], "</head>", "<meta>")
  expect(text).toBe("<p>x</p><meta></head><b>1</b><b>2</b>")
  expect(chunks).toBe(5)
})
