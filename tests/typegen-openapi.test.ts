import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import {
  fetchOpenApi,
  openApiTypes,
  parseOpenApiFlag,
  readOpenApiDocuments,
  writeOpenApiCache,
} from "../packages/hamur/src/build/typegen-openapi.ts"
import { linkPackages } from "./utils/app.ts"
import { diagnostic } from "../packages/hamur/src/shared/diagnostics/index.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

const REPO = join(import.meta.dir, "..")
const CLI = join(REPO, "packages/hamur/bin/hamur.ts")

const PETSTORE = {
  openapi: "3.1.0",
  info: { title: "Petstore", version: "1.0.0" },
  paths: {
    "/pets": {
      get: {
        parameters: [{ name: "limit", in: "query", required: false, schema: { type: "integer" } }],
        responses: {
          "200": {
            description: "pets",
            content: { "application/json": { schema: { type: "array", items: { $ref: "#/components/schemas/Pet" } } } },
          },
        },
      },
      post: {
        requestBody: {
          required: true,
          content: { "application/json": { schema: { $ref: "#/components/schemas/NewPet" } } },
        },
        responses: {
          "201": {
            description: "created",
            content: { "application/json": { schema: { $ref: "#/components/schemas/Pet" } } },
          },
        },
      },
    },
    "/pets/{petId}": {
      get: {
        parameters: [{ name: "petId", in: "path", required: true, schema: { type: "integer" } }],
        responses: {
          "200": {
            description: "a pet",
            content: { "application/json": { schema: { $ref: "#/components/schemas/Pet" } } },
          },
        },
      },
    },
  },
  components: {
    schemas: {
      Pet: {
        type: "object",
        required: ["id", "name"],
        properties: {
          id: { type: "integer" },
          name: { type: "string" },
          tag: { type: ["string", "null"] },
          status: { enum: ["available", "sold"] },
        },
      },
      NewPet: { type: "object", required: ["name"], properties: { name: { type: "string" }, tag: { type: "string" } } },
    },
  },
}

const CHECK = `import { $fetch } from "hamur/app";

type Pet = { id: number; name: string; tag?: string | null; status?: "available" | "sold" };

export async function check(): Promise<void> {
  const pet = await $fetch("https://petstore.test/pets/1");
  const asPet: Pet = pet;
  const back: typeof pet = {} as Pet;
  const pets: Pet[] = await $fetch("https://petstore.test/pets", { query: { limit: 5 } });
  const created: Pet = await $fetch("https://petstore.test/pets", { method: "POST", body: { name: "Rex" } });
  // @ts-expect-error name is a string
  await $fetch("https://petstore.test/pets", { method: "POST", body: { name: 1 } });
  // @ts-expect-error the body is required
  await $fetch("https://petstore.test/pets", { method: "POST" });
  // @ts-expect-error limit is a number
  await $fetch("https://petstore.test/pets", { query: { limit: "many" } });
  const elsewhere = await $fetch("https://other.test/pets/1");
  // @ts-expect-error a URL no document describes is unknown
  const notPet: Pet = elsewhere;
  void [asPet, back, pets, created, notPet];
}
`

let root: string

async function run(cmd: string[]) {
  const proc = Bun.spawn(cmd, { cwd: root, stdout: "pipe", stderr: "pipe", env: { ...process.env, NO_COLOR: "1" } })
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ])
  return { stdout: stdout + stderr, code }
}

const typegen = (...args: string[]) => run([process.execPath, CLI, "typegen", root, ...args])

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "hamur-typegen-openapi-"))
  await linkPackages(root)
  await Bun.write(
    join(root, "hamur.config.ts"),
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", typescript: { openapi: { petstore: { source: "petstore.json", baseURL: "https://petstore.test" } } } }));\n`,
  )
  await Bun.write(join(root, "petstore.json"), JSON.stringify(PETSTORE))
  await Bun.write(
    join(root, "app/pages/index.ts"),
    `export default function Home(): string {\n  return "<main></main>";\n}\n`,
  )
  await Bun.write(join(root, "app/check.ts"), CHECK)
  await Bun.write(
    join(root, "tsconfig.json"),
    JSON.stringify({
      extends: "./.hamur/tsconfig.json",
      compilerOptions: { typeRoots: [join(REPO, "node_modules/@types")] },
    }),
  )
})

afterAll(() => rm(root, { recursive: true, force: true }))

describe("typescript.openapi", () => {
  test("hamur typegen writes openapi-<name>.d.ts and joins the route table", async () => {
    const result = await typegen()
    expect(result.code).toBe(0)
    const types = await Bun.file(join(root, ".hamur/types/openapi-petstore.d.ts")).text()
    expect(types).toContain(`"https://petstore.test/pets": { "GET"`)
    expect(types).toContain(`export type Pet = Schemas["Pet"];`)
    expect(await Bun.file(join(root, ".hamur/types/server.d.ts")).text()).toContain(
      `import("./openapi-petstore").Static`,
    )
  }, 120_000)

  test("$fetch under baseURL is typed, and every @ts-expect-error line fails", async () => {
    expect((await typegen()).code).toBe(0)
    const result = await run([
      process.execPath,
      join(REPO, "node_modules/typescript/bin/tsc"),
      "--noEmit",
      "-p",
      "tsconfig.json",
    ])
    expect(result.stdout).toBe("")
    expect(result.code).toBe(0)
  }, 120_000)

  test("--openapi generates an entry without config", async () => {
    const result = await typegen("--openapi", "other=petstore.json@https://other.test/v1")
    expect(result.code).toBe(0)
    expect(await Bun.file(join(root, ".hamur/types/openapi-other.d.ts")).text()).toContain(
      `"https://other.test/v1/pets"`,
    )
    await typegen()
    expect(await Bun.file(join(root, ".hamur/types/openapi-other.d.ts")).exists()).toBe(false)
  }, 120_000)

  test("--openapi needs name=source@baseURL", async () => {
    const result = await typegen("--openapi", "petstore")
    expect(result.code).toBe(1)
    expect(result.stdout).toContain(`HAMUR_E1464 --openapi must be <name>=<source>@<baseURL> (got "petstore")`)
  }, 120_000)

  test("a URL not fetched yet warns once in a command that does not fetch, and writes no types", async () => {
    await Bun.write(
      join(root, "remote.config.ts"),
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", typescript: { openapi: { petstore: { source: "https://petstore.test/openapi.json", baseURL: "https://petstore.test" } } } }));\n`,
    )
    const result = await run([process.execPath, CLI, "routes", root, "--config", "remote.config.ts"])
    expect(result.code).toBe(0)
    expect(result.stdout).toContain(
      diagnostic(
        "HAMUR_W1219",
        "typescript.openapi.petstore: https://petstore.test/openapi.json is not fetched yet; run hamur typegen",
      ),
    )
    expect(await Bun.file(join(root, ".hamur/types/openapi-petstore.d.ts")).exists()).toBe(false)
  }, 120_000)

  test("hamur typegen fetches a URL with the accept header and writes the document as JSON", async () => {
    const seen: Array<[string, string | null]> = []
    const document = await fetchOpenApi("petstore", "https://petstore.test/openapi.yaml", async (url, init) => {
      seen.push([url, new Headers(init.headers).get("accept")])
      return new Response("openapi: 3.2.0\npaths: {}\n", { headers: { "content-type": "application/yaml" } })
    })
    expect(document).toEqual({ openapi: "3.2.0", paths: {} })
    expect(seen).toEqual([["https://petstore.test/openapi.yaml", "application/json, application/yaml"]])
    await expect(
      fetchOpenApi("petstore", "https://petstore.test/x", async () => new Response("", { status: 404 })),
    ).rejects.toThrow("HAMUR_E1468 typescript.openapi.petstore: GET https://petstore.test/x answered 404")
  })
})

describe("the document", () => {
  const warnings: string[] = []
  const generate = (document: unknown) =>
    openApiTypes("petstore", document, "https://petstore.test/", (message) => warnings.push(message))

  test("a keyword outside the subset types as unknown with one warning naming its pointer", () => {
    warnings.length = 0
    const types = generate({
      openapi: "3.2.0",
      paths: {},
      components: {
        schemas: { Pet: { type: "object", properties: { tag: { patternProperties: { "^x": { type: "string" } } } } } },
      },
    })
    expect(types).toContain("tag?: unknown")
    expect(warnings).toEqual([
      diagnostic(
        "HAMUR_W1220",
        `typescript.openapi.petstore #/components/schemas/Pet/properties/tag: "patternProperties" is typed as unknown`,
      ),
    ])
  })

  test("a remote $ref is an error", () => {
    expect(() =>
      generate({
        openapi: "3.1.0",
        paths: {
          "/pets": {
            get: {
              responses: {
                "200": { content: { "application/json": { schema: { $ref: "https://x.test/y.json#/Z" } } } },
              },
            },
          },
        },
      }),
    ).toThrow(
      `HAMUR_E1471 typescript.openapi.petstore: remote $ref "https://x.test/y.json#/Z" at #/paths/~1pets/get/responses/200/content/application~1json/schema is not supported; bundle the document first`,
    )
  })

  test("another version is an error", () => {
    expect(() => generate({ swagger: "2.0", paths: {} })).toThrow(
      `HAMUR_E1470 typescript.openapi.petstore: openapi "2.0" is not supported; use an OpenAPI 3.0, 3.1 or 3.2 document`,
    )
  })

  test("nullable, oneOf, allOf and a path parameter inside a segment", () => {
    const types = generate({
      openapi: "3.0.3",
      paths: {
        "/files/{name}.json": {
          get: {
            responses: {
              "200": {
                content: {
                  "application/json": {
                    schema: {
                      allOf: [
                        { $ref: "#/components/schemas/A" },
                        { type: "object", properties: { b: { type: "string", nullable: true } } },
                      ],
                    },
                  },
                },
              },
            },
          },
        },
      },
      components: { schemas: { A: { oneOf: [{ type: "string" }, { type: "integer" }] } } },
    })
    expect(types).toContain("`${string}.json`")
    expect(types).toContain(`(string | number)`)
    expect(types).toContain("b?: string | null")
  })

  test("the index type of an object with additionalProperties also holds its named fields", () => {
    const types = generate({
      openapi: "3.1.0",
      paths: {},
      components: {
        schemas: {
          Both: {
            type: "object",
            required: ["id"],
            properties: { id: { type: "integer" } },
            additionalProperties: { type: "string" },
          },
          Open: { type: "object", properties: { id: { type: "integer" } }, additionalProperties: { type: "string" } },
          Any: { type: "object", properties: { id: { type: "integer" } }, additionalProperties: true },
        },
      },
    })
    expect(types).toContain(`"Both": ({ id: number } & { [key: string]: string | number });`)
    expect(types).toContain(`"Open": ({ id?: number } & { [key: string]: string | number | undefined });`)
    expect(types).toContain(`"Any": ({ id?: number } & { [key: string]: unknown });`)
  })

  test("a schema named Array or Record is not exported over the global type", () => {
    const types = generate({
      openapi: "3.1.0",
      paths: {},
      components: { schemas: { Array: { type: "string" }, Record: { type: "string" }, Pet: { type: "string" } } },
    })
    expect(types).toContain(`export type Pet = Schemas["Pet"];`)
    expect(types).not.toContain("export type Array =")
    expect(types).not.toContain("export type Record =")
  })

  test("x-hamur-authorize stays a string literal type on its operation", () => {
    const types = generate({
      openapi: "3.2.0",
      paths: {
        "/docs": {
          put: {
            "x-hamur-authorize": { action: "update", resource: ["Document", "Folder"] },
            responses: { "200": { content: { "application/json": { schema: { type: "string" } } } } },
          },
        },
      },
    })
    expect(types).toContain(`"x-hamur-authorize": { action: "update"; resource: ["Document", "Folder"] }`)
  })
})

test("a fetched document is read only for the source it was fetched from", async () => {
  const buildDir = await mkdtemp(join(tmpdir(), "hamur-openapi-cache-"))
  const read = (source: string) =>
    readOpenApiDocuments({
      rootDir: buildDir,
      buildDir,
      typescript: { openapi: { petstore: { source, baseURL: "http://localhost" } } },
    })
  try {
    await writeOpenApiCache(buildDir, "petstore", "https://petstore.test/one.json", { openapi: "3.1.0" })
    expect((await read("https://petstore.test/one.json")).map(([, document]) => document)).toEqual([
      { openapi: "3.1.0" },
    ])
    expect(await read("https://petstore.test/two.json")).toEqual([])
  } finally {
    await rm(buildDir, { recursive: true, force: true })
  }
})

describe("the errors of a document", () => {
  test("a name that is not lower-case letters, digits and dashes is refused", () => {
    expect(() => parseOpenApiFlag("Pet Store=api.json@http://localhost")).toThrow(
      'HAMUR_E1465 typescript.openapi name "Pet Store" must be lower-case letters, digits and "-"',
    )
  })

  test("a document that does not parse, a request that fails and a file that is missing are refused", async () => {
    await expect(
      fetchOpenApi("petstore", "https://petstore.test/x.json", async () => new Response("{")),
    ).rejects.toThrow("HAMUR_E1466 typescript.openapi.petstore: https://petstore.test/x.json is not valid JSON:")
    await expect(
      fetchOpenApi("petstore", "https://petstore.test/x.yaml", async () => new Response("a: 1\nb: &b [*b]\n")),
    ).rejects.toThrow(
      "https://petstore.test/x.yaml is not valid YAML: line 2: it has the alias *b, which makes a cycle",
    )
    await expect(
      fetchOpenApi("petstore", "https://petstore.test/x", async () => {
        throw new Error("offline")
      }),
    ).rejects.toThrow("HAMUR_E1467 typescript.openapi.petstore: GET https://petstore.test/x failed: offline")
    await expect(
      readOpenApiDocuments({
        rootDir: tmpdir(),
        buildDir: tmpdir(),
        typescript: { openapi: { petstore: { source: "none-such.json", baseURL: "http://localhost" } } },
      }),
    ).rejects.toThrow("HAMUR_E1469 typescript.openapi.petstore: none-such.json not found")
  })

  test("a document that is not an object is refused", () => {
    expect(() => openApiTypes("petstore", 3, "http://localhost")).toThrow(
      "HAMUR_E1472 typescript.openapi.petstore: the document is not an object",
    )
  })
})
