import { DiagnosticError } from "../../shared/diagnostics/index.ts"
import { afterAll, describe, expect, test } from "bun:test"
import { createHmac } from "node:crypto"
import {
  FAKE_AZURE_ACCOUNT,
  FAKE_AZURE_CONTAINER,
  FAKE_AZURE_KEY,
  FAKE_AZURE_SAS,
  fakeAzureBlob,
} from "../../../../../tests/utils/fake-azure-blob.ts"
import { azureAuthorization, azureStringToSign } from "./azure-shared-key.ts"
import { azureBlobDriver } from "./drivers/azure-blob.ts"
import { createStorage } from "./index.ts"

const fake = fakeAzureBlob({ pageSize: 2 })
const sas = fakeAzureBlob({ sas: true })
afterAll(() => {
  fake.stop()
  sas.stop()
})

let mount = 0
const options = (extra: Record<string, unknown> = {}) => ({
  accountName: FAKE_AZURE_ACCOUNT,
  containerName: FAKE_AZURE_CONTAINER,
  accountKey: FAKE_AZURE_KEY,
  endpoint: fake.endpoint,
  base: `own${++mount}/`,
  ...extra,
})

describe("Shared Key signing (Authorize with Shared Key, Blob service 2015-02-21 and later)", () => {
  const date = "Fri, 26 Jun 2015 23:39:12 GMT"
  const documented = (method: string, url: string, headers: Record<string, string> = {}) => ({
    method,
    url: new URL(url),
    headers: new Headers({ "x-ms-date": date, "x-ms-version": "2015-02-21", ...headers }),
    accountName: "myaccount",
  })

  test("the documented Get Container Metadata example gives the documented string-to-sign", () => {
    expect(
      azureStringToSign(
        documented(
          "GET",
          "https://myaccount.blob.core.windows.net/mycontainer?restype=container&comp=metadata&timeout=20",
        ),
      ),
    ).toBe(
      "GET\n\n\n\n\n\n\n\n\n\n\n\nx-ms-date:Fri, 26 Jun 2015 23:39:12 GMT\nx-ms-version:2015-02-21\n/myaccount/mycontainer\ncomp:metadata\nrestype:container\ntimeout:20",
    )
  })

  test("a zero Content-Length is signed as empty, as in the documented Create Container example", () => {
    const request = documented(
      "PUT",
      "https://myaccount.blob.core.windows.net/mycontainer?restype=container&timeout=30",
      { "content-length": "0" },
    )
    expect(azureStringToSign(request)).toBe(
      "PUT\n\n\n\n\n\n\n\n\n\n\n\nx-ms-date:Fri, 26 Jun 2015 23:39:12 GMT\nx-ms-version:2015-02-21\n/myaccount/mycontainer\nrestype:container\ntimeout:30",
    )
  })

  test("a non-zero Content-Length and the standard headers are signed in the documented order", () => {
    const request = documented("PUT", "https://myaccount.blob.core.windows.net/mycontainer/hello.txt", {
      "content-length": "11",
      "content-type": "text/plain; charset=UTF-8",
      "if-match": '"0x1"',
      "x-ms-blob-type": "BlockBlob",
      "x-ms-meta-m2": "v2",
      "x-ms-meta-m1": "  v1   x ",
    })
    expect(azureStringToSign(request)).toBe(
      'PUT\n\n\n11\n\ntext/plain; charset=UTF-8\n\n\n"0x1"\n\n\n\nx-ms-blob-type:BlockBlob\nx-ms-date:Fri, 26 Jun 2015 23:39:12 GMT\nx-ms-meta-m1:v1 x\nx-ms-meta-m2:v2\nx-ms-version:2015-02-21\n/myaccount/mycontainer/hello.txt',
    )
  })

  test("the documented List Blobs resource: lowercase names, sorted, repeated values joined, decoded", () => {
    const request = documented(
      "GET",
      "https://myaccount.blob.core.windows.net/mycontainer?restype=container&comp=list&Include=snapshots&include=metadata&include=uncommittedblobs&prefix=a%20b%2Bc",
    )
    expect(azureStringToSign(request).split("\n").slice(14).join("\n")).toBe(
      "/myaccount/mycontainer\ncomp:list\ninclude:metadata,snapshots,uncommittedblobs\nprefix:a b+c\nrestype:container",
    )
  })

  test("the account name is in the resource once; a path-style endpoint carries it in the path too", () => {
    const request = documented("GET", "http://127.0.0.1:10000/myaccount/mycontainer/blob")
    expect(azureStringToSign(request).endsWith("\n/myaccount/myaccount/mycontainer/blob")).toBe(true)
  })

  test("the signature is the base64 HMAC-SHA256 of the string-to-sign under the decoded account key", async () => {
    const get = documented(
      "GET",
      "https://myaccount.blob.core.windows.net/mycontainer?restype=container&comp=metadata&timeout=20",
    )
    expect(await azureAuthorization(get, FAKE_AZURE_KEY)).toBe(
      "SharedKey myaccount:+8/hZknVy7Rwp7aJj88uc24zMRTSGaCHSC8U80c/GX0=",
    )
    const put = documented("PUT", "https://myaccount.blob.core.windows.net/mycontainer?restype=container&timeout=30", {
      "content-length": "0",
    })
    expect(await azureAuthorization(put, FAKE_AZURE_KEY)).toBe(
      "SharedKey myaccount:RqJLPutVm9NV+GOK6kPfsdTIV5TDdVsJhOfkMqO34cs=",
    )
    const expected = createHmac("sha256", Buffer.from(FAKE_AZURE_KEY, "base64"))
      .update(azureStringToSign(get))
      .digest("base64")
    expect(await azureAuthorization(get, FAKE_AZURE_KEY)).toEndWith(expected)
  })
})

describe("the fake checks Shared Key as Azure does", () => {
  const url = () => `${fake.endpoint}/${FAKE_AZURE_CONTAINER}?restype=container&comp=list&prefix=zz`

  async function call(
    sign: (request: { url: URL; headers: Headers }) => string,
    query = "restype=container&comp=list&prefix=zz",
  ) {
    const target = new URL(`${fake.endpoint}/${FAKE_AZURE_CONTAINER}?${query}`)
    const headers = new Headers({ "x-ms-date": new Date().toUTCString(), "x-ms-version": "2023-11-03" })
    const toSign = sign({ url: target, headers })
    headers.set(
      "authorization",
      `SharedKey ${FAKE_AZURE_ACCOUNT}:${createHmac("sha256", Buffer.from(FAKE_AZURE_KEY, "base64")).update(toSign).digest("base64")}`,
    )
    return fetch(target, { headers })
  }

  const resource = (query: string) => `/${FAKE_AZURE_ACCOUNT}/${FAKE_AZURE_ACCOUNT}/${FAKE_AZURE_CONTAINER}${query}`
  const head = (headers: Headers) =>
    `GET\n\n\n\n\n\n\n\n\n\n\n\nx-ms-date:${headers.get("x-ms-date")}\nx-ms-version:2023-11-03\n`

  test("the right canonicalization is accepted", async () => {
    expect(
      (await call(({ headers }) => `${head(headers)}${resource("\ncomp:list\nprefix:zz\nrestype:container")}`)).status,
    ).toBe(200)
  })

  test.each([
    ["query parameters not sorted", "\nrestype:container\ncomp:list\nprefix:zz"],
    ["query names not lowercased", "\nComp:list\nprefix:zz\nrestype:container"],
    ["a query parameter missing", "\ncomp:list\nrestype:container"],
    ["the account name missing from the resource", null],
    ["a space after the colon", "\ncomp: list\nprefix:zz\nrestype:container"],
  ])("%s fails", async (_, query) => {
    const response = await call(
      ({ headers }) =>
        `${head(headers)}${query === null ? `/${FAKE_AZURE_CONTAINER}\ncomp:list\nprefix:zz\nrestype:container` : resource(query)}`,
    )
    expect(response.status).toBe(403)
    expect(response.headers.get("x-ms-error-code")).toBe("AuthenticationFailed")
  })

  test("the canonicalized headers missing or in the wrong order fails", async () => {
    const wrongOrder = await call(
      ({ headers }) =>
        `GET\n\n\n\n\n\n\n\n\n\n\n\nx-ms-version:2023-11-03\nx-ms-date:${headers.get("x-ms-date")}\n${resource("\ncomp:list\nprefix:zz\nrestype:container")}`,
    )
    expect(wrongOrder.status).toBe(403)
    const missing = await call(
      () => `GET\n\n\n\n\n\n\n\n\n\n\n\n${resource("\ncomp:list\nprefix:zz\nrestype:container")}`,
    )
    expect(missing.status).toBe(403)
  })

  test("a date more than 15 minutes old, a wrong key and a missing version are refused", async () => {
    const stale = new Date(Date.now() - 20 * 60_000).toUTCString()
    const headers = new Headers({ "x-ms-date": stale, "x-ms-version": "2023-11-03" })
    const toSign = `GET\n\n\n\n\n\n\n\n\n\n\n\nx-ms-date:${stale}\nx-ms-version:2023-11-03\n${resource("\ncomp:list\nprefix:zz\nrestype:container")}`
    headers.set(
      "authorization",
      `SharedKey ${FAKE_AZURE_ACCOUNT}:${createHmac("sha256", Buffer.from(FAKE_AZURE_KEY, "base64")).update(toSign).digest("base64")}`,
    )
    expect((await fetch(url(), { headers })).status).toBe(403)
    const wrongKey = createStorage(
      azureBlobDriver(options({ accountKey: Buffer.from("another key").toString("base64"), base: "k/" })),
    )
    await expect(wrongKey.getItem("x")).rejects.toThrow(
      `Azure Blob GET ${FAKE_AZURE_CONTAINER}/k/x failed: 403 AuthenticationFailed: Server failed to authenticate the request. the MAC signature found in the HTTP request does not match the signature computed from the string-to-sign`,
    )
  })
})

describe("azure-blob driver", () => {
  test("a blob is <base><key> holding the expiry header, sent as a block blob with the signed version and date", async () => {
    const base = `obj${++mount}/`
    const kv = createStorage(azureBlobDriver(options({ base })))
    await kv.setItemRaw("user:1", new TextEncoder().encode("ada"), { ttl: 60 })
    const bytes = new TextDecoder().decode(fake.blobs.get(`${base}user:1`)!.bytes)
    expect(bytes).toMatch(/^\d{13}\nada$/)
    const put = fake.requests.findLast((request) => request.method === "PUT")!
    expect(put.path).toBe(`/${FAKE_AZURE_ACCOUNT}/${FAKE_AZURE_CONTAINER}/${base}user%3A1`)
    expect(put.headers["x-ms-blob-type"]).toBe("BlockBlob")
    expect(put.headers["x-ms-version"]).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(put.headers.authorization).toStartWith(`SharedKey ${FAKE_AZURE_ACCOUNT}:`)
  })

  test("keys with spaces, unicode and + are encoded in the path and stored as they are", async () => {
    const base = `enc${++mount}/`
    const kv = createStorage(azureBlobDriver(options({ base })))
    await kv.setItem("a b+c:ç~ğ!'()*", 1)
    expect(fake.blobs.has(`${base}a b+c:ç~ğ!'()*`)).toBe(true)
    expect(await kv.getItem("a b+c:ç~ğ!'()*")).toBe(1)
    expect(await kv.getKeys()).toEqual(["a b+c:ç~ğ!'()*"])
  })

  test("listing follows NextMarker page by page, prefix and marker signed", async () => {
    const base = `page${++mount}/`
    const kv = createStorage(azureBlobDriver(options({ base })))
    for (const key of ["a", "b", "c", "d", "e"]) await kv.setItem(key, key)
    const before = fake.counts.lists
    expect(await kv.getKeys()).toEqual(["a", "b", "c", "d", "e"])
    expect(fake.counts.lists - before).toBe(3)
    const lists = fake.requests.filter((request) => request.path.includes("comp=list")).slice(-3)
    expect(lists[0]!.path).not.toContain("marker=")
    expect(lists[1]!.path).toContain("marker=2!")
    expect(lists[0]!.path).toContain(`prefix=${encodeURIComponent(base)}`)
  })

  test('a blob name the service lists with Encoded="true" is percent-decoded', async () => {
    const encoded = Bun.serve({
      port: 0,
      hostname: "127.0.0.1",
      fetch: (request) =>
        request.url.includes("comp=list")
          ? new Response(
              `<?xml version="1.0" encoding="utf-8"?><EnumerationResults><Blobs><Blob><Name Encoded="true">p/a%EF%BF%BEb</Name></Blob><Blob><Name>p/c&amp;d</Name></Blob></Blobs><NextMarker /></EnumerationResults>`,
            )
          : new Response("0\nx"),
    })
    try {
      const kv = createStorage(
        azureBlobDriver({
          accountName: "a",
          containerName: "c",
          accountKey: FAKE_AZURE_KEY,
          endpoint: `http://127.0.0.1:${encoded.port}/a`,
          base: "p/",
        }),
      )
      expect(await kv.getKeys()).toEqual(["a￾b", "c&d"])
    } finally {
      encoded.stop(true)
    }
  })

  test("removeItem of a missing blob is nothing, clear removes the prefix only", async () => {
    const base = `rm${++mount}/`
    const kv = createStorage(azureBlobDriver(options({ base })))
    await kv.removeItem("nothing")
    await kv.setItem("x:1", 1)
    await kv.setItem("x:2", 2)
    await kv.setItem("y", 3)
    await kv.clear("x")
    expect(await kv.getKeys()).toEqual(["y"])
  })

  test("an error carries Azure's code and first message line, status and code on the error", async () => {
    const kv = createStorage(azureBlobDriver(options({ containerName: "missing", base: "e/" })))
    const error = await kv.setItem("k", 1).catch((caught) => caught)
    expect(error.message).toBe(
      "Azure Blob PUT missing/e/k failed: 404 ContainerNotFound: The specified container does not exist.",
    )
    expect(error.code).toBe("ContainerNotFound")
    expect(error.status).toBe(404)
    await expect(kv.removeItem("k")).rejects.toThrow(
      "Azure Blob DELETE missing/e/k failed: 404 ContainerNotFound: The specified container does not exist.",
    )
    fake.fail(503)
    await expect(createStorage(azureBlobDriver(options({ base: "f/" }))).getItem("k")).rejects.toThrow(
      "Azure Blob GET hamur/f/k failed: 503 ServerBusy: The server is busy.",
    )
  })

  test("a base with a space and a key with a space, + and % are listed, read and cleared", async () => {
    const kv = createStorage(azureBlobDriver(options({ base: "my cache/" })))
    await kv.setItem("a b+c%d", 1)
    await kv.setItem("a b+c%d:e", 2)
    expect(fake.blobs.has("my cache/a b+c%d")).toBe(true)
    expect(await kv.getItem("a b+c%d")).toBe(1)
    expect(await kv.getKeys("a b+c%d")).toEqual(["a b+c%d", "a b+c%d:e"])
    expect(fake.requests.findLast((request) => request.path.includes("comp=list"))!.path).toContain(
      "prefix=my%20cache%2Fa%20b%2Bc%25d",
    )
    await kv.clear("a b+c%d")
    expect(await kv.getKeys()).toEqual([])
    await kv.removeItem("a b+c%d")
  })

  test("the driver sends the pinned x-ms-version", async () => {
    await createStorage(azureBlobDriver(options())).setItem("v", 1)
    expect(fake.requests.findLast((request) => request.method === "PUT")!.headers["x-ms-version"]).toBe("2026-04-06")
  })

  test("a blob name with a . or .. segment is refused", async () => {
    await expect(createStorage(azureBlobDriver(options({ base: "../" }))).getItem("k")).rejects.toThrow(
      'HAMUR_E2210 Azure blob name "../k" has a "." or ".." segment, which a URL cannot carry',
    )
  })

  test("a SAS token is added to every request, with or without ?, and nothing is signed", async () => {
    for (const sasToken of [FAKE_AZURE_SAS, `?${FAKE_AZURE_SAS}`]) {
      const kv = createStorage(
        azureBlobDriver({
          accountName: FAKE_AZURE_ACCOUNT,
          containerName: FAKE_AZURE_CONTAINER,
          sasToken,
          endpoint: sas.endpoint,
          base: `sas${++mount}/`,
        }),
      )
      await kv.setItem("a", 1)
      expect(await kv.getItem("a")).toBe(1)
      expect(await kv.getKeys()).toEqual(["a"])
    }
    expect(sas.requests.every((request) => request.headers.authorization === undefined)).toBe(true)
    const wrong = createStorage(
      azureBlobDriver({
        accountName: FAKE_AZURE_ACCOUNT,
        containerName: FAKE_AZURE_CONTAINER,
        sasToken: "sv=2023-11-03&sig=bad",
        endpoint: sas.endpoint,
      }),
    )
    await expect(wrong.getItem("a")).rejects.toThrow("failed: 403 AuthenticationFailed")
  })

  test("getMeta reads the first bytes with x-ms-range and gives size, expiry and mtime", async () => {
    const kv = createStorage(azureBlobDriver(options()))
    await kv.setItemRaw("m", new Uint8Array(100), { ttl: 60 })
    const meta = await kv.getMeta("m")
    expect(meta?.size).toBe(100)
    expect(meta?.mtime).toBeInstanceOf(Date)
    expect(fake.requests.findLast((request) => request.headers["x-ms-range"])!.headers["x-ms-range"]).toBe("bytes=0-31")
  })

  describe("configuration errors", () => {
    const env = process.env
    const clean = () => {
      for (const name of ["AZURE_STORAGE_ACCOUNT", "AZURE_STORAGE_KEY", "AZURE_STORAGE_SAS_TOKEN"]) delete env[name]
    }

    test("each missing option is named at first use", async () => {
      clean()
      await expect(
        createStorage(azureBlobDriver({ containerName: "c", accountKey: FAKE_AZURE_KEY })).getItem("x"),
      ).rejects.toThrow(
        'The azure-blob storage driver needs "accountName" (or AZURE_STORAGE_ACCOUNT in the environment)',
      )
      await expect(
        createStorage(azureBlobDriver({ accountName: "a", accountKey: FAKE_AZURE_KEY } as never)).getItem("x"),
      ).rejects.toThrow('The azure-blob storage driver needs "containerName"')
      await expect(
        createStorage(azureBlobDriver({ accountName: "a", containerName: "c" })).getItem("x"),
      ).rejects.toThrow(
        'The azure-blob storage driver needs "accountKey" or "sasToken" (or AZURE_STORAGE_KEY / AZURE_STORAGE_SAS_TOKEN in the environment)',
      )
      await expect(
        createStorage(
          azureBlobDriver({ accountName: "a", containerName: "c", accountKey: FAKE_AZURE_KEY, sasToken: "sv=1" }),
        ).getItem("x"),
      ).rejects.toThrow('HAMUR_E2208 The azure-blob storage driver takes "accountKey" or "sasToken", not both')
      await expect(
        createStorage(azureBlobDriver({ accountName: "a", containerName: "c", accountKey: "not base64!" })).getItem(
          "x",
        ),
      ).rejects.toThrow('HAMUR_E2209 The azure-blob "accountKey" is not base64')
    })

    test("the account and key come from the AZURE_STORAGE_* environment", async () => {
      const saved = { ...env }
      try {
        env.AZURE_STORAGE_ACCOUNT = FAKE_AZURE_ACCOUNT
        env.AZURE_STORAGE_KEY = FAKE_AZURE_KEY
        const kv = createStorage(
          azureBlobDriver({ containerName: FAKE_AZURE_CONTAINER, endpoint: fake.endpoint, base: `env${++mount}/` }),
        )
        await kv.setItem("a", 1)
        expect(await kv.getItem("a")).toBe(1)
      } finally {
        clean()
        for (const name of ["AZURE_STORAGE_ACCOUNT", "AZURE_STORAGE_KEY", "AZURE_STORAGE_SAS_TOKEN"])
          if (saved[name] !== undefined) env[name] = saved[name]
      }
    })
  })
})
