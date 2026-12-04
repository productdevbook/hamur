import { beforeAll, describe, expect } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { subsetFont } from "../../packages/fonts/src/subset/sfnt.ts"
import { writeWoff2 } from "../../packages/fonts/src/subset/woff2.ts"
import { browserDescribe, browserTest, preview, SERVER_TIMEOUT } from "./runner.ts"

const FULL = new Uint8Array(
  readFileSync(join(import.meta.dir, "../../packages/fonts/test/fixtures/Poppins-Regular.ttf")),
)

function cut(text: string): Uint8Array {
  const result = subsetFont(FULL, text)
  if (result.outlines !== "glyf") throw new Error(`not cut: ${result.outlines}`)
  return writeWoff2(result.tables)
}

// Each letter is drawn on its own at a fixed x, so the dropped GPOS kerning does not move the subset's letters.
const DRAW = (full: string, subset: string) => `(async () => {
  const bytes = (text) => Uint8Array.from(atob(text), (char) => char.charCodeAt(0));
  const faces = [new FontFace("Full", bytes(${JSON.stringify(full)})), new FontFace("Subset", bytes(${JSON.stringify(subset)}))];
  await Promise.all(faces.map((face) => face.load()));
  for (const face of faces) document.fonts.add(face);
  const draw = (family, char) => {
    const canvas = document.createElement("canvas");
    canvas.width = 120;
    canvas.height = 120;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#000";
    ctx.font = '72px "' + family + '"';
    ctx.fillText(char, 10, 90);
    return ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  };
  const differ = (a, b) => {
    let count = 0;
    for (let i = 0; i < a.length; i += 4) if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) count++;
    return count;
  };
  const perLetter = {};
  let ink = 0, otherDiffers = 0;
  for (const char of "Hello") {
    const full = draw("Full", char);
    perLetter[char] = differ(full, draw("Subset", char));
    otherDiffers += differ(full, draw("monospace", char));
    for (let i = 0; i < full.length; i += 4) if (full[i] < 128) ink++;
  }
  return { perLetter, ink, otherDiffers };
})()`

browserDescribe("a TrueType font subset by Hamur renders as the full font", () => {
  describe("conformance-html · preview", () => {
    let origin = ""
    beforeAll(async () => void (origin = (await preview("html")).origin), SERVER_TIMEOUT)

    browserTest(
      '"Hello" in the WOFF2 subset is pixel for pixel the full TTF',
      { label: "html-fonts-subset", origin: () => origin },
      async (page) => {
        const subset = cut("Hello")
        expect(subset.byteLength).toBeLessThan(FULL.byteLength * 0.1)
        await page.goto("/")
        const base64 = (bytes: Uint8Array) => Buffer.from(bytes).toString("base64")
        const result = await page.evaluate<{ perLetter: Record<string, number>; ink: number; otherDiffers: number }>(
          DRAW(base64(FULL), base64(subset)),
        )
        console.log(`differing pixels per letter: ${JSON.stringify(result.perLetter)}`)
        expect(result.ink).toBeGreaterThan(1000)
        expect(result.otherDiffers).toBeGreaterThan(0)
        expect(Object.values(result.perLetter).reduce((sum, count) => sum + count, 0)).toBe(0)
      },
    )
  })
})
