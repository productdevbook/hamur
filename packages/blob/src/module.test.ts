import { afterAll, afterEach, describe, expect, test } from "bun:test"
import { join } from "node:path"
import { build } from "../../hamur/src/build/build.ts"
import { createContext } from "../../hamur/src/build/context.ts"
import { createApp, linkPackages, serveOutput, type FakeApp } from "../../../tests/utils/app.ts"
import { fakeS3 } from "../../../tests/utils/fake-s3.ts"
import { useMultipartUpload } from "./client/index.ts"
import { presetDefault } from "./build/setup.ts"
import module from "./index.ts"
import { diagnostic } from "hamur/kit"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../hamur/src/config/use.ts"))

const TIMEOUT = 90_000
const apps: FakeApp[] = []

afterEach(async () => {
  for (const app of apps.splice(0)) await app.cleanup()
})

const FILES = `import { defineHandler } from "hamur/server";
import { UPLOAD_SECRET } from "#hamur/env/private";
import { ensureBlob, handleMultipartUpload, useBlob } from "@hamur/blob/server";

const path = (input: unknown) => {
  const value = (input as { pathname: string | string[] }).pathname;
  return Array.isArray(value) ? value.join("/") : value;
};

export const store = defineHandler({
  route: "/files/**:pathname",
  method: "PUT",
  raw: true,
  async handler(input, { event }) {
    const note = event.request.headers.get("x-note");
    return useBlob().put(path(input), event.request.body!, {
      contentType: event.request.headers.get("content-type") ?? undefined,
      ...(note ? { customMetadata: { note } } : {}),
    });
  },
});

export const file = defineHandler({
  route: "/files/**:pathname",
  method: "GET",
  raw: true,
  handler: (input, { event }) => useBlob().serve(event, path(input)),
});

export const info = defineHandler({
  route: "/info/**:pathname",
  method: "GET",
  raw: true,
  handler: async (input) => (await useBlob().head(path(input))) ?? { missing: true },
});

export const listing = defineHandler({
  route: "/list",
  method: "GET",
  raw: true,
  async handler() {
    const page = await useBlob().list({ folded: true });
    return { blobs: page.blobs.map((blob) => blob.pathname), folders: page.folders };
  },
});

export const remove = defineHandler({
  route: "/files/**:pathname",
  method: "DELETE",
  raw: true,
  async handler(input) {
    await useBlob().delete(path(input));
    return { deleted: true };
  },
});

export const upload = defineHandler({
  method: "*",
  route: "/upload/:action",
  raw: true,
  handler: ({ action }, { event }) => handleMultipartUpload(event, { action, pathname: (name) => \`uploads/\${name}\`, ensure: { maxSize: "1MB" }, secret: UPLOAD_SECRET }),
});

export const check = defineHandler({
  route: "/check",
  method: "POST",
  raw: true,
  async handler(_, { event }) {
    ensureBlob(await event.request.blob(), { maxSize: "8MB", types: ["image"] });
    return { ok: true };
  },
});
`

const SERVER = {
  "server/index.ts": `export { store, file, info, listing, remove, upload, check } from "./files.ts";\n`,
  "server/files.ts": FILES,
}

const ENV_FILE = `import { defineEnv } from "hamur";
export default defineEnv({ UPLOAD_SECRET: { default: "${"u".repeat(32)}" }, BLOB_SECRET: { default: "" } });
`

async function appOf(blob: string | undefined, preset: string, files: Record<string, string> = {}): Promise<FakeApp> {
  const config = `import blob from "@hamur/blob";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: ${JSON.stringify(preset)}, use: [blob(${blob ?? ""})] }));`
  const app = await createApp(
    { "app/pages/index.ts": `export default () => "home";`, "app/env.ts": ENV_FILE, ...files },
    config,
  )
  apps.push(app)
  await linkPackages(app.root)
  return app
}

const buildError = (app: FakeApp) =>
  createContext({ rootDir: app.root })
    .then(build)
    .then(
      () => "",
      (error: Error) => error.message,
    )

/** The routes of FILES against `origin`, the same on every preset. */
async function roundTrip(origin: string): Promise<void> {
  const put = (path: string, body: BodyInit, headers: Record<string, string> = {}) =>
    fetch(`${origin}/files/${path}`, { method: "PUT", body, headers }).then((response) => response.json())
  const stored = await put("docs/digits.txt", "0123456789abcdefghij", {
    "content-type": "text/plain",
    "x-note": "first",
  })
  expect(stored).toMatchObject({
    pathname: "docs/digits.txt",
    contentType: "text/plain",
    size: 20,
    customMetadata: { note: "first" },
  })
  await put("logo.svg", "<svg/>", { "content-type": "image/svg+xml" })

  const full = await fetch(`${origin}/files/docs/digits.txt`)
  expect([full.status, full.headers.get("content-type"), full.headers.get("etag"), await full.text()]).toEqual([
    200,
    "text/plain",
    stored.etag,
    "0123456789abcdefghij",
  ])
  const range = await fetch(`${origin}/files/docs/digits.txt`, { headers: { range: "bytes=0-9" } })
  expect([range.status, range.headers.get("content-range"), (await range.arrayBuffer()).byteLength]).toEqual([
    206,
    "bytes 0-9/20",
    10,
  ])
  const unsatisfiable = await fetch(`${origin}/files/docs/digits.txt`, { headers: { range: "bytes=99-" } })
  expect([unsatisfiable.status, unsatisfiable.headers.get("content-range")]).toEqual([416, "bytes */20"])
  await unsatisfiable.body?.cancel()
  const cached = await fetch(`${origin}/files/docs/digits.txt`, { headers: { "if-none-match": stored.etag } })
  expect(cached.status).toBe(304)
  const svg = await fetch(`${origin}/files/logo.svg`)
  expect(svg.headers.get("content-security-policy")).toBe("default-src 'none'; style-src 'unsafe-inline'; sandbox")
  expect(svg.headers.get("x-content-type-options")).toBe("nosniff")
  expect(svg.headers.get("cache-control")).toBe("private, no-cache")
  await svg.body?.cancel()

  expect(await fetch(`${origin}/info/docs/digits.txt`).then((response) => response.json())).toMatchObject({
    customMetadata: { note: "first" },
    size: 20,
  })
  expect(await fetch(`${origin}/list`).then((response) => response.json())).toEqual({
    blobs: ["logo.svg"],
    folders: ["docs/"],
  })
  expect(
    await fetch(`${origin}/files/docs/digits.txt`, { method: "DELETE" }).then((response) => response.json()),
  ).toEqual({ deleted: true })
  const gone = await fetch(`${origin}/files/docs/digits.txt`)
  expect(gone.status).toBe(404)
  expect((await gone.json()).message).toBe("Blob not found")

  const tooBig = await fetch(`${origin}/check`, {
    method: "POST",
    body: new Blob([new Uint8Array(Math.round(9.2 * 1024 * 1024))], { type: "image/png" }),
  })
  expect([tooBig.status, (await tooBig.json()).message]).toEqual([400, "File size 9.2MB is over 8MB"])
  const text = await fetch(`${origin}/check`, { method: "POST", body: new Blob(["x"], { type: "text/plain" }) })
  expect([text.status, (await text.json()).message]).toEqual([
    400,
    "File type text/plain is not allowed (allowed: image)",
  ])

  const sent: number[] = []
  const uploaded = await useMultipartUpload(`${origin}/upload`)(
    new File(["multipart"], "m.txt", { type: "text/plain" }),
    { onProgress: (bytes) => sent.push(bytes) },
  ).completed
  expect([uploaded.pathname, uploaded.size, sent]).toEqual(["uploads/m.txt", 9, [9]])
  expect(await fetch(`${origin}/files/uploads/m.txt`).then((response) => response.text())).toBe("multipart")
  await expect(
    useMultipartUpload(`${origin}/upload`)(new File([new Uint8Array(2 * 1024 * 1024)], "big.bin")).completed,
  ).rejects.toMatchObject({ status: 400, message: "File size 2.0MB is over 1MB" })
  const wrong = await fetch(`${origin}/upload/create`)
  expect([wrong.status, (await wrong.json()).message]).toEqual([405, 'The upload step "create" takes POST'])
}

test("the module is named blob", () => {
  expect(module.meta).toEqual({ name: "blob" })
})

describe("built apps", () => {
  test(
    "on bun the default is fs at .data/blob; a built server puts, serves, lists and deletes",
    async () => {
      const app = await appOf(undefined, "bun", SERVER)
      await build(await createContext({ rootDir: app.root }))
      const served = await serveOutput(app.root, "bun")
      try {
        await roundTrip(served.origin)
        const { id } = await Bun.file(join(app.root, ".data/blob/meta/logo%2Esvg.json")).json()
        expect(await Bun.file(join(app.root, `.data/blob/objects/logo%2Esvg.${id}.data`)).text()).toBe("<svg/>")
      } finally {
        await served.stop()
      }
    },
    TIMEOUT,
  )

  test(
    "on node the default fs store serves the same",
    async () => {
      const app = await appOf(undefined, "node", SERVER)
      await build(await createContext({ rootDir: app.root }))
      const served = await serveOutput(app.root, "node")
      try {
        await roundTrip(served.origin)
      } finally {
        await served.stop()
      }
    },
    TIMEOUT,
  )

  describe("s3 against the signature-checking fake", () => {
    const s3 = fakeS3({ pageSize: 1000 })
    afterAll(() => s3.stop())
    for (const runtime of ["bun", "node"] as const) {
      test(
        `on ${runtime}, customMetadata round-trips as x-amz-meta-* and the secret comes from env("BLOB_SECRET")`,
        async () => {
          const config = `{ driver: "s3", bucket: "test", endpoint: ${JSON.stringify(s3.endpoint)}, accessKeyId: "k", secretAccessKey: env("BLOB_SECRET"), base: "${runtime}/" }`
          const app = await appOf(config, runtime, SERVER)
          await app.write(
            "hamur.config.ts",
            `import { env } from "hamur";
import blob from "@hamur/blob";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "${runtime}", use: [blob(${config})] }));`,
          )
          await build(await createContext({ rootDir: app.root }))
          const served = await serveOutput(app.root, runtime, { BLOB_SECRET: "s" })
          try {
            await roundTrip(served.origin)
            expect(s3.meta.get(`${runtime}/logo.svg`)).toMatchObject({ contentType: "image/svg+xml", metadata: {} })
            expect([...s3.objects.keys()].filter((key) => key.startsWith(`${runtime}/`))).toEqual([
              `${runtime}/logo.svg`,
              `${runtime}/uploads/m.txt`,
            ])
          } finally {
            await served.stop()
          }
        },
        TIMEOUT,
      )
    }
  })

  test(
    "on cloudflare the default is the BLOB binding; the worker serves through it",
    async () => {
      const app = await appOf(undefined, "cloudflare", {
        ...SERVER,
        "wrangler.jsonc": `{ "r2_buckets": [{ "binding": "BLOB", "bucket_name": "files" }] }`,
      })
      await build(await createContext({ rootDir: app.root }))
      await app.write("run.mjs", RUNNER)
      const child = Bun.spawn(["node", join(app.root, "run.mjs")], { cwd: app.root, stdout: "pipe", stderr: "pipe" })
      const [out, err, code] = await Promise.all([
        new Response(child.stdout).text(),
        new Response(child.stderr).text(),
        child.exited,
      ])
      expect({ code, err }).toEqual({ code: 0, err: "" })
      expect(JSON.parse(out)).toEqual({
        put: { status: 200, pathname: "a/logo.svg", contentType: "image/svg+xml" },
        range: { status: 206, length: 10, contentRange: "bytes 0-9/20" },
        svg: "default-src 'none'; style-src 'unsafe-inline'; sandbox",
        keys: ["a/digits.txt", "a/logo.svg"],
      })
    },
    TIMEOUT,
  )
})

const RUNNER = `import { registerHooks } from "node:module";

registerHooks({ resolve: (specifier, context, next) => (specifier === "cloudflare:workers" ? { url: "data:text/javascript,export const env = globalThis.__env;", shortCircuit: true } : next(specifier, context)) });
const objects = new Map();
const objectOf = (key) => objects.get(key).object;
const BLOB = {
  head: async (key) => (objects.has(key) ? objectOf(key) : null),
  get: async (key, options) => {
    if (!objects.has(key)) return null;
    const { bytes, object } = objects.get(key);
    if (options?.onlyIf && '"' + options.onlyIf.etagMatches + '"' !== object.httpEtag) return object;
    const part = options?.range ? bytes.subarray(options.range.offset, options.range.offset + options.range.length) : bytes;
    return { ...object, body: new Blob([part]).stream(), arrayBuffer: async () => part.slice().buffer };
  },
  put: async (key, value, options = {}) => {
    const bytes = value instanceof Blob ? new Uint8Array(await value.arrayBuffer()) : value.slice();
    const object = { key, size: bytes.length, httpEtag: '"e' + bytes.length + '"', uploaded: new Date(), httpMetadata: options.httpMetadata, customMetadata: options.customMetadata };
    objects.set(key, { bytes, object });
    return object;
  },
  createMultipartUpload: async () => { throw new Error("no multipart in this run"); },
  delete: async (keys) => void [keys].flat().forEach((key) => objects.delete(key)),
  list: async ({ prefix = "" } = {}) => ({ objects: [...objects.keys()].filter((key) => key.startsWith(prefix)).map(objectOf), truncated: false, delimitedPrefixes: [] }),
};
globalThis.__env = { BLOB };
const worker = (await import("./.output/server/index.mjs")).default;
const call = (path, init) => worker.fetch(new Request("http://x" + path, init), {}, { waitUntil() {} });
const put = await call("/files/a/logo.svg", { method: "PUT", body: "<svg/>", headers: { "content-type": "image/svg+xml" } });
const stored = await put.json();
await call("/files/a/digits.txt", { method: "PUT", body: "0123456789abcdefghij", headers: { "content-type": "text/plain" } });
const range = await call("/files/a/digits.txt", { headers: { range: "bytes=0-9" } });
const svg = await call("/files/a/logo.svg");
await svg.body?.cancel();
process.stdout.write(JSON.stringify({
  put: { status: put.status, pathname: stored.pathname, contentType: stored.contentType },
  range: { status: range.status, length: (await range.arrayBuffer()).byteLength, contentRange: range.headers.get("content-range") },
  svg: svg.headers.get("content-security-policy"),
  keys: [...objects.keys()].sort(),
}));
`

describe("build errors", () => {
  test(
    "vercel and netlify need blob.driver",
    async () => {
      expect(await buildError(await appOf(undefined, "vercel"))).toBe(
        diagnostic(
          {
            code: "HAMUR_E5203",
            message:
              '@hamur/blob needs blob.driver on the vercel preset: its file system does not keep files; use "s3"',
          },
          {},
        ),
      )
      expect(await buildError(await appOf(undefined, "netlify"))).toBe(
        diagnostic(
          {
            code: "HAMUR_E5203",
            message:
              '@hamur/blob needs blob.driver on the netlify preset: its file system does not keep files; use "s3"',
          },
          {},
        ),
      )
    },
    TIMEOUT,
  )

  test(
    "every static preset keeps fs as its default and takes it",
    async () => {
      for (const preset of ["cloudflare-pages-static", "vercel-static", "github-pages"]) {
        expect([preset, presetDefault(preset)?.driver]).toEqual([preset, "fs"])
        expect([preset, await buildError(await appOf(`{ driver: "fs" }`, preset))]).toEqual([preset, ""])
      }
    },
    TIMEOUT * 3,
  )

  test(
    "fs on cloudflare and cloudflare-r2 on bun are refused",
    async () => {
      expect(await buildError(await appOf(`{ driver: "fs" }`, "cloudflare"))).toBe(
        diagnostic(
          {
            code: "HAMUR_E5205",
            message:
              '@hamur/blob: the "fs" driver cannot run on the "cloudflare" preset (it runs on: bun, node, static)',
          },
          {},
        ),
      )
      expect(await buildError(await appOf(`{ driver: "cloudflare-r2" }`, "bun"))).toBe(
        diagnostic(
          {
            code: "HAMUR_E5205",
            message: '@hamur/blob: the "cloudflare-r2" driver cannot run on the "bun" preset (it runs on: cloudflare)',
          },
          {},
        ),
      )
    },
    TIMEOUT,
  )

  test(
    "a cloudflare build fails when the wrangler config declares no r2_buckets entry for the binding",
    async () => {
      expect(await buildError(await appOf(undefined, "cloudflare"))).toBe(
        diagnostic(
          {
            code: "HAMUR_E5206",
            message:
              'blob uses the cloudflare-r2 binding "BLOB", which the app\'s wrangler config does not declare; add an r2_buckets entry with binding "BLOB"',
          },
          {},
        ),
      )
      const named = await appOf(`{ driver: "cloudflare-r2", binding: "FILES" }`, "cloudflare", {
        "wrangler.json": `{ "r2_buckets": [{ "binding": "BLOB", "bucket_name": "x" }] }`,
      })
      expect(await buildError(named)).toBe(
        diagnostic(
          {
            code: "HAMUR_E5206",
            message:
              'blob uses the cloudflare-r2 binding "FILES", which the app\'s wrangler config does not declare; add an r2_buckets entry with binding "FILES"',
          },
          {},
        ),
      )
    },
    TIMEOUT,
  )

  test(
    "a known id writes the r2_buckets entry; the app's own entry wins",
    async () => {
      const bucketsOf = async (app: FakeApp) =>
        (await Bun.file(join(app.root, ".output/wrangler.json")).json()).r2_buckets
      try {
        process.env.HAMUR_CF_BLOB_ID = "uploads"
        const env = await appOf(undefined, "cloudflare")
        await build(await createContext({ rootDir: env.root }))
        expect(await bucketsOf(env)).toEqual([{ binding: "BLOB", bucket_name: "uploads" }])

        process.env.HAMUR_CF_FILES_ID = "from-env"
        const named = await appOf(`{ driver: "cloudflare-r2", binding: "FILES" }`, "cloudflare")
        await build(
          await createContext({
            rootDir: named.root,
            overrides: { cloudflare: { bindings: { FILES: { id: "from-config" } } } },
          }),
        )
        expect(await bucketsOf(named)).toEqual([{ binding: "FILES", bucket_name: "from-config" }])

        const own = await appOf(undefined, "cloudflare", {
          "wrangler.json": `{ "r2_buckets": [{ "binding": "BLOB", "bucket_name": "mine" }] }`,
        })
        await build(await createContext({ rootDir: own.root }))
        expect(await bucketsOf(own)).toEqual([{ binding: "BLOB", bucket_name: "mine" }])
      } finally {
        delete process.env.HAMUR_CF_BLOB_ID
        delete process.env.HAMUR_CF_FILES_ID
      }
    },
    TIMEOUT,
  )

  test(
    "a known id does not write a binding whose name the app's config already uses for another kind",
    async () => {
      try {
        process.env.HAMUR_CF_BLOB_ID = "uploads"
        const vars = await appOf(undefined, "cloudflare", { "wrangler.json": `{ "vars": { "BLOB": "x" } }` })
        expect(await buildError(vars)).toBe(
          diagnostic(
            {
              code: "HAMUR_E5202",
              message: `blob.binding "BLOB" is already the vars binding of the app's wrangler config; set blob.binding to another name`,
            },
            {},
          ),
        )
      } finally {
        delete process.env.HAMUR_CF_BLOB_ID
      }
    },
    TIMEOUT,
  )

  test(
    "a wrong option is a build error naming the key",
    async () => {
      expect(await buildError(await appOf(`{ driver: "r2" }`, "bun"))).toBe(
        diagnostic(
          { code: "HAMUR_E5201", message: 'blob.driver must be "fs", "s3" or "cloudflare-r2" (got "r2")' },
          {},
        ),
      )
    },
    TIMEOUT,
  )
})

describe("blob.dev", () => {
  const template = async (app: FakeApp, dev: boolean) => {
    const hamur = await createContext({ rootDir: app.root, dev })
    const text = await hamur.vfs.source("#hamur/blob/config", "server")
    const json = (name: string) => JSON.parse(new RegExp(`export const ${name} = (.*);`).exec(text)![1]!)
    return {
      config: json("config"),
      prerender: json("prerender"),
      preset: json("preset"),
      bodyLimit: json("bodyLimit"),
      drivers: [...text.matchAll(/^ {2}"([a-z0-9-]+)":/gm)].map((match) => match[1]),
      hamur,
    }
  }

  test(
    "dev replaces the config under hamur dev and in the prerender; the build itself keeps the configured driver",
    async () => {
      const app = await appOf(
        `{ driver: "cloudflare-r2", dev: { driver: "fs", base: ".data/dev-blob" } }`,
        "cloudflare",
      )
      const built = await template(app, false)
      expect([built.config, built.prerender, built.drivers]).toEqual([
        { driver: "cloudflare-r2", binding: "BLOB", base: "" },
        { driver: "fs", base: ".data/dev-blob" },
        ["cloudflare-r2", "fs"],
      ])
      expect([built.preset, built.bodyLimit]).toEqual(["cloudflare", 100_000_000])
      const dev = await template(app, true)
      expect([dev.preset, dev.bodyLimit]).toEqual([null, 134217728])
      expect([dev.config, dev.prerender, dev.drivers]).toEqual([
        { driver: "fs", base: ".data/dev-blob" },
        { driver: "fs", base: ".data/dev-blob" },
        ["fs"],
      ])
    },
    TIMEOUT,
  )

  test(
    "under hamur dev, no blob key gives fs at .data/blob on every preset, and cloudflare-r2 without dev is refused",
    async () => {
      const vercel = await template(await appOf(undefined, "vercel"), true)
      expect(vercel.config).toEqual({ driver: "fs", base: ".data/blob" })
      const r2 = await template(await appOf(`{ driver: "cloudflare-r2" }`, "cloudflare"), true)
      expect(
        await r2.hamur.hooks.callHook("build:before").then(
          () => "",
          (error: Error) => error.message,
        ),
      ).toBe(
        diagnostic(
          {
            code: "HAMUR_E5204",
            message:
              '@hamur/blob: the "cloudflare-r2" driver cannot run under hamur dev (it runs on: cloudflare); set blob.dev',
          },
          {},
        ),
      )
    },
    TIMEOUT,
  )
})
