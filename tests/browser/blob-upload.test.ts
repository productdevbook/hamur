import { beforeAll, describe, expect } from "bun:test"
import { mkdtemp, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { browserDescribe, browserTest, editFile, previewChanged, SERVER_TIMEOUT, type Page } from "./runner.ts"
import { withUse } from "../utils/config.ts"

const HANDLER = `import { defineHandler } from "hamur/server";
import { handleMultipartUpload } from "@hamur/blob/server";
import { UPLOAD_SECRET } from "#hamur/env/private";

export const blobUpload = defineHandler({
  method: "*",
  route: "/upload/:action",
  raw: true,
  handler: ({ action }, { event }) => handleMultipartUpload(event, { action, pathname: (name) => \`uploads/\${name}\`, ensure: { maxSize: "1MB" }, secret: UPLOAD_SECRET }),
});
`

const REACT_PAGE = `import { useState } from "react";
import { useMultipartUpload } from "@hamur/blob/client";

const upload = useMultipartUpload("/upload");

export default function BlobUpload() {
  const [stored, setStored] = useState("none");
  const [sent, setSent] = useState(0);
  return (
    <main>
      <input type="file" data-blob-upload onChange={(event) => {
        const file = event.currentTarget.files?.[0];
        if (file) upload(file, { onProgress: (bytes) => setSent(bytes) }).completed.then((object) => setStored(object.pathname), (error: Error) => setStored(\`error \${error.message}\`));
      }} />
      <p>{\`Stored: \${stored}\`}</p>
      <p>{\`Sent: \${sent}\`}</p>
    </main>
  );
}
`

const HTML_PAGE = `export default function BlobUpload(): string {
  return \`<main><input type="file" data-blob-upload><p id="stored">Stored: none</p><p id="sent">Sent: 0</p></main>\`;
}
`

const HTML_PLUGIN = `import { definePlugin } from "hamur/app";
import { useMultipartUpload } from "@hamur/blob/client";

const upload = useMultipartUpload("/upload");

export default definePlugin((app) => {
  app.hooks.hookOnce("app:mounted", () => {
    document.addEventListener("change", (event) => {
      const input = (event.target as Element).closest<HTMLInputElement>("input[data-blob-upload]");
      const file = input?.files?.[0];
      if (!file) return;
      const show = (id: string, text: string) => void (document.getElementById(id)!.textContent = text);
      upload(file, { onProgress: (bytes) => show("sent", \`Sent: \${bytes}\`) }).completed.then(
        (object) => show("stored", \`Stored: \${object.pathname}\`),
        (error: Error) => show("stored", \`Stored: error \${error.message}\`),
      );
    });
  });
});
`

const uploadSteps = (page: Page, from: number) =>
  page.requests
    .slice(from)
    .map((url) => new URL(url).pathname)
    .filter((path) => path.startsWith("/upload/"))

/** Chooses `path` in the page's file input as a user would; Chrome fires its change event. */
async function chooseFile(page: Page, path: string): Promise<void> {
  const { root } = await page.session.send<{ root: { nodeId: number } }>("DOM.getDocument", {})
  const { nodeId } = await page.session.send<{ nodeId: number }>("DOM.querySelector", {
    nodeId: root.nodeId,
    selector: "input[data-blob-upload]",
  })
  await page.session.send("DOM.setFileInputFiles", { nodeId, files: [path] })
}

browserDescribe("a file input uploads through useMultipartUpload and handleMultipartUpload", () => {
  let files = ""
  beforeAll(async () => {
    files = await mkdtemp(join(tmpdir(), "hamur-blob-upload-"))
    await writeFile(join(files, "hello.txt"), "hello multipart")
    await writeFile(join(files, "big.bin"), new Uint8Array(2 * 1024 * 1024))
  })

  for (const library of ["react", "html"]) {
    describe(`conformance-${library} · built with @hamur/blob`, () => {
      let server: Awaited<ReturnType<typeof previewChanged>> | undefined
      const target = {
        label: `${library}-blob-upload`,
        origin: () => server!.origin,
        output: () => server?.output() ?? "",
      }

      beforeAll(async () => {
        server = await previewChanged(library, "blob-upload", async (root) => {
          await editFile(
            root,
            "hamur.config.ts",
            (source) => 'import blob from "@hamur/blob";\n' + withUse(source, "blob()"),
          )
          await Bun.write(
            join(root, "app/env.ts"),
            `import { defineEnv } from "hamur";\nexport default defineEnv({ UPLOAD_SECRET: { default: "${"u".repeat(32)}" } });\n`,
          )
          await Bun.write(join(root, "server/blob-upload.ts"), HANDLER)
          await editFile(
            root,
            "server/index.ts",
            (source) => `${source}export { blobUpload } from "./blob-upload.ts";\n`,
          )
          if (library === "react") {
            await Bun.write(join(root, "app/pages/blob-upload.tsx"), REACT_PAGE)
          } else {
            await Bun.write(join(root, "app/pages/blob-upload.ts"), HTML_PAGE)
            await Bun.write(join(root, "app/plugins/blob-upload.client.ts"), HTML_PLUGIN)
          }
        })
      }, SERVER_TIMEOUT)

      browserTest("the chosen file is stored and the page lists its pathname", target, async (page) => {
        await page.goto("/blob-upload")
        await page.settle()
        const from = page.requests.length
        await chooseFile(page, join(files, "hello.txt"))
        await page.waitForLines(["Stored: uploads/hello.txt", "Sent: 15"])
        expect(uploadSteps(page, from)).toEqual(["/upload/create", "/upload/upload", "/upload/complete"])
        const stored = await fetch(`${server!.origin}/upload/create`, { method: "GET" })
        expect(stored.status).toBe(405)
        await stored.arrayBuffer()
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      })

      browserTest("a file over the handler's maxSize is refused at create with its message", target, async (page) => {
        await page.goto("/blob-upload")
        await page.settle()
        const from = page.requests.length
        await chooseFile(page, join(files, "big.bin"))
        await page.waitForText("Stored: error File size 2.0MB is over 1MB")
        expect(uploadSteps(page, from)).toEqual(["/upload/create"])
        expect(page.problems((entry) => entry.text.includes("status of 400"))).toEqual([])
      })
    })
  }
})
