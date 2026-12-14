import { DiagnosticError } from "../../shared/diagnostics/index.ts"
import { afterAll, describe, expect, setSystemTime, test } from "bun:test"
import { fakeS3 } from "../../../../../tests/utils/fake-s3.ts"
import { presignS3, s3Url, sha256Hex, signS3Request, signV4, UNSIGNED_PAYLOAD } from "./sigv4.ts"

describe("AWS SigV4 test suite (aws-sig-v4-test-suite, 2015-08-30)", () => {
  const credentials = {
    region: "us-east-1",
    service: "service",
    accessKeyId: "AKIDEXAMPLE",
    secretAccessKey: "wJalrXUtnFEMI/K7MDENG+bPxRfiCYEXAMPLEKEY",
  }
  const date = new Date("2015-08-30T12:36:00Z")
  const sign = async (method: string, url: string, headers: Record<string, string> = {}, body = "") =>
    signV4({
      ...credentials,
      method,
      url: new URL(url),
      headers: new Headers(headers),
      payloadHash: await sha256Hex(body),
      date,
    })

  test("get-vanilla", async () => {
    expect(await sign("GET", "https://example.amazonaws.com/")).toBe(
      "AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE/20150830/us-east-1/service/aws4_request, SignedHeaders=host;x-amz-date, Signature=5fa00fa31553b73ebf1942676e86291e8372ff2a2260956d9b8aae1d763fbf31",
    )
  })

  test("post-vanilla", async () => {
    expect(await sign("POST", "https://example.amazonaws.com/")).toBe(
      "AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE/20150830/us-east-1/service/aws4_request, SignedHeaders=host;x-amz-date, Signature=5da7c1a2acd57cee7505fc6676e4e544621c30862966e37dddb68e92efbe5d6b",
    )
  })

  test("get-vanilla-query-order-key-case", async () => {
    expect(await sign("GET", "https://example.amazonaws.com/?Param2=value2&Param1=value1")).toBe(
      "AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE/20150830/us-east-1/service/aws4_request, SignedHeaders=host;x-amz-date, Signature=b97d918cfa904a5beff61c982a1b6f458b799221646efd99d3219ec94cdf2500",
    )
  })

  test("post-x-www-form-urlencoded", async () => {
    expect(
      await sign(
        "POST",
        "https://example.amazonaws.com/",
        { "Content-Type": "application/x-www-form-urlencoded" },
        "Param1=value1",
      ),
    ).toBe(
      "AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE/20150830/us-east-1/service/aws4_request, SignedHeaders=content-type;host;x-amz-date, Signature=ff11897932ad3f4e8b18135d722051e5ac45fc38421b1da7b9d196a0fe09473a",
    )
  })
})

describe("signS3Request", () => {
  const options = {
    bucket: "examplebucket",
    accessKeyId: "AKIAIOSFODNN7EXAMPLE",
    secretAccessKey: "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY",
    virtualHostedStyle: true,
  }

  test("the GET Object example of the S3 SigV4 documentation", async () => {
    setSystemTime(new Date("2013-05-24T00:00:00Z"))
    try {
      const request = await signS3Request(
        { ...options, endpoint: "https://s3.amazonaws.com" },
        { method: "GET", key: "test.txt", headers: { Range: "bytes=0-9" } },
      )
      expect(request.url).toBe("https://examplebucket.s3.amazonaws.com/test.txt")
      expect(request.headers.get("x-amz-content-sha256")).toBe(
        "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
      )
      expect(request.headers.get("authorization")).toBe(
        "AWS4-HMAC-SHA256 Credential=AKIAIOSFODNN7EXAMPLE/20130524/us-east-1/s3/aws4_request, SignedHeaders=host;range;x-amz-content-sha256;x-amz-date, Signature=f0e8bdb87c964420e857bd35b5d6ed310bd44f0170aba48dd91039c6036bdb41",
      )
    } finally {
      setSystemTime()
    }
  })

  test("a byte body is hashed, a stream body is UNSIGNED-PAYLOAD, and a session token is sent and signed", async () => {
    const bytes = await signS3Request(
      { ...options, sessionToken: "token" },
      { method: "put", key: "a", body: new Uint8Array([1, 2, 3]) },
    )
    expect(bytes.method).toBe("PUT")
    expect(bytes.headers.get("x-amz-content-sha256")).toBe(await sha256Hex(new Uint8Array([1, 2, 3])))
    expect(bytes.headers.get("x-amz-security-token")).toBe("token")
    expect(bytes.headers.get("authorization")).toContain(
      "SignedHeaders=host;x-amz-content-sha256;x-amz-date;x-amz-security-token,",
    )
    const empty = () => new ReadableStream({ start: (controller) => controller.close() })
    const stream = await signS3Request(options, {
      method: "PUT",
      key: "a",
      body: empty(),
      headers: { "content-length": "0" },
    })
    expect(stream.headers.get("x-amz-content-sha256")).toBe(UNSIGNED_PAYLOAD)
    expect(stream.headers.get("authorization")).toContain("SignedHeaders=content-length;host;")
    await expect(signS3Request(options, { method: "put", key: "big.bin", body: empty() })).rejects.toThrow(
      'HAMUR_E2234 signS3Request needs a "content-length" header for a stream body (S3 refuses a chunked upload): PUT big.bin',
    )
  })

  test("path-style and virtual-hosted URLs, for AWS, R2 and MinIO endpoints", () => {
    expect(s3Url({ ...options, virtualHostedStyle: false }, "a/b").href).toBe(
      "https://s3.us-east-1.amazonaws.com/examplebucket/a/b",
    )
    expect(s3Url({ ...options, region: "eu-west-1" }, "a").href).toBe(
      "https://examplebucket.s3.eu-west-1.amazonaws.com/a",
    )
    expect(
      s3Url(
        { ...options, virtualHostedStyle: false, endpoint: "https://acc.r2.cloudflarestorage.com", region: "auto" },
        "k",
      ).href,
    ).toBe("https://acc.r2.cloudflarestorage.com/examplebucket/k")
    expect(s3Url({ ...options, endpoint: "https://acc.r2.cloudflarestorage.com" }, "k").href).toBe(
      "https://examplebucket.acc.r2.cloudflarestorage.com/k",
    )
    expect(s3Url({ ...options, virtualHostedStyle: false, endpoint: "http://127.0.0.1:9000/minio/" }, "k").href).toBe(
      "http://127.0.0.1:9000/minio/examplebucket/k",
    )
    expect(
      s3Url({ ...options, virtualHostedStyle: false, endpoint: "http://127.0.0.1:9000" }, "", {
        "list-type": "2",
        prefix: "a b",
      }).href,
    ).toBe("http://127.0.0.1:9000/examplebucket?list-type=2&prefix=a%20b")
    expect(s3Url(options, "").href).toBe("https://examplebucket.s3.us-east-1.amazonaws.com/")
  })

  test("keys and query values are RFC 3986 encoded in the URL and in the signature", async () => {
    expect(s3Url(options, "dir/a b+c:ç!*'()~.txt").pathname).toBe("/dir/a%20b%2Bc%3A%C3%A7%21%2A%27%28%29~.txt")
    expect(s3Url(options, "x", { b: "1+1", a: "=&" }).search).toBe("?a=%3D%26&b=1%2B1")
    expect(() => s3Url(options, "a/../b")).toThrow(
      'HAMUR_E2182 S3 key "a/../b" has a "." or ".." segment, which a URL cannot carry',
    )
    expect(() => s3Url(options, "./b")).toThrow(DiagnosticError)
  })
})

describe("presignS3", () => {
  const options = {
    bucket: "examplebucket",
    accessKeyId: "AKIAIOSFODNN7EXAMPLE",
    secretAccessKey: "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY",
    virtualHostedStyle: true,
  }

  test("the presigned URL example of the S3 SigV4 documentation (query auth)", async () => {
    setSystemTime(new Date("2013-05-24T00:00:00Z"))
    try {
      expect(
        await presignS3(
          { ...options, endpoint: "https://s3.amazonaws.com" },
          { method: "GET", key: "test.txt", expiresIn: 86400 },
        ),
      ).toBe(
        "https://examplebucket.s3.amazonaws.com/test.txt?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=AKIAIOSFODNN7EXAMPLE%2F20130524%2Fus-east-1%2Fs3%2Faws4_request&X-Amz-Date=20130524T000000Z&X-Amz-Expires=86400&X-Amz-SignedHeaders=host&X-Amz-Signature=aeeed9bbccd4d02ee5c0109b86d86835f995330da4c265957d157751f604d404",
      )
    } finally {
      setSystemTime()
    }
  })

  test("matches botocore 1.34.46's generate_presigned_url for a key with a space, +, %, unicode, sub-delims and /", async () => {
    const key = "dir/a b+%ç~!'()*.txt"
    const credentials = { ...options, virtualHostedStyle: false, region: "eu-west-1", sessionToken: "tok/en+=" }
    const expected = (expires: string, signedHeaders: string, signature: string) =>
      `https://s3.eu-west-1.amazonaws.com/examplebucket/dir/a%20b%2B%25%C3%A7~%21%27%28%29%2A.txt?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=AKIAIOSFODNN7EXAMPLE%2F20261102%2Feu-west-1%2Fs3%2Faws4_request&X-Amz-Date=20261102T123456Z&X-Amz-Expires=${expires}&X-Amz-Security-Token=tok%2Fen%2B%3D&X-Amz-SignedHeaders=${signedHeaders}&X-Amz-Signature=${signature}`
    setSystemTime(new Date("2026-11-02T12:34:56Z"))
    try {
      expect(await presignS3(credentials, { method: "GET", key, expiresIn: 3600 })).toBe(
        expected("3600", "host", "037cc91a91e2f4144d51472e961f0f5f7fb53900559b32df1ff52504cf186064"),
      )
      expect(await presignS3(credentials, { method: "PUT", key, expiresIn: 600, contentType: "text/plain" })).toBe(
        expected("600", "content-type%3Bhost", "05539b55425352d33c00bbb0fc3193847137cca3e9bef2de38152d24dbe05093"),
      )
    } finally {
      setSystemTime()
    }
  })

  test("an X-Amz-* name in query, in any case, is refused", async () => {
    for (const name of ["X-Amz-Signature", "x-amz-expires", "X-AMZ-Date"]) {
      await expect(
        presignS3(options, { method: "GET", key: "a", expiresIn: 60, query: { [name]: "1" } }),
      ).rejects.toThrow(
        new DiagnosticError(
          "HAMUR_E2237",
          `presignS3 query cannot set "${name}": the X-Amz-* parameters are the signature's`,
        ),
      )
    }
  })

  test("signs content-type, content-length, the session token and the query, path-style or virtual-hosted, with the key encoded", async () => {
    const url = new URL(
      await presignS3(
        { ...options, virtualHostedStyle: false, region: "eu-west-1", sessionToken: "tok/en+=" },
        {
          method: "PUT",
          key: "dir/a b+ç.txt",
          expiresIn: 60,
          contentType: "text/plain",
          contentLength: 5,
          query: { partNumber: "1", uploadId: "u1/+=" },
        },
      ),
    )
    expect(url.origin + url.pathname).toBe("https://s3.eu-west-1.amazonaws.com/examplebucket/dir/a%20b%2B%C3%A7.txt")
    expect(url.searchParams.get("X-Amz-SignedHeaders")).toBe("content-length;content-type;host")
    expect(url.searchParams.get("X-Amz-Security-Token")).toBe("tok/en+=")
    expect(url.searchParams.get("X-Amz-Credential")).toMatch(
      /^AKIAIOSFODNN7EXAMPLE\/\d{8}\/eu-west-1\/s3\/aws4_request$/,
    )
    expect(url.searchParams.get("partNumber")).toBe("1")
    expect(url.searchParams.get("uploadId")).toBe("u1/+=")
    expect(url.search).toContain("uploadId=u1%2F%2B%3D")
    expect(url.search).toMatch(/&X-Amz-Signature=[0-9a-f]{64}$/)
    expect(new URL(await presignS3(options, { method: "GET", key: "a", expiresIn: 1 })).host).toBe(
      "examplebucket.s3.us-east-1.amazonaws.com",
    )
  })

  test("expiresIn is 1 to 604800 whole seconds and contentLength a whole number of bytes", async () => {
    for (const expiresIn of [0, 604801, 1.5, Number.NaN]) {
      await expect(presignS3(options, { method: "GET", key: "a", expiresIn })).rejects.toThrow(
        `HAMUR_E2235 presign expiresIn must be 1 to 604800 seconds (got ${expiresIn})`,
      )
    }
    await expect(presignS3(options, { method: "GET", key: "a", expiresIn: 0 })).rejects.toThrow(DiagnosticError)
    await expect(presignS3(options, { method: "PUT", key: "a", expiresIn: 60, contentLength: -1 })).rejects.toThrow(
      "HAMUR_E2236 presignS3 contentLength must be a whole number of bytes (got -1)",
    )
    expect(await presignS3(options, { method: "GET", key: "a", expiresIn: 604800 })).toContain("X-Amz-Expires=604800&")
    await expect(presignS3(options, { method: "GET", key: "a/../b", expiresIn: 60 })).rejects.toThrow(
      'HAMUR_E2182 S3 key "a/../b" has a "." or ".." segment, which a URL cannot carry',
    )
  })

  describe("against the S3 fake", () => {
    const s3 = fakeS3()
    afterAll(() => s3.stop())
    const credentials = { bucket: "test", endpoint: s3.endpoint, accessKeyId: "k", secretAccessKey: "s" }
    const refused = async (response: Response) => [
      response.status,
      /<Code>([^<]*)<\/Code><Message>([^<]*)</.exec(await response.text())?.slice(1),
    ]
    const mismatch = [403, ["SignatureDoesNotMatch", "signature does not match"]]

    test("a presigned PUT stores the object with its signed type and a presigned GET reads it", async () => {
      const key = "up/a b+ç.txt"
      const put = await presignS3(
        { ...credentials, sessionToken: "t" },
        { method: "PUT", key, expiresIn: 60, contentType: "text/plain" },
      )
      expect(
        (await fetch(put, { method: "PUT", body: "hello", headers: { "content-type": "text/plain" } })).status,
      ).toBe(200)
      expect(new TextDecoder().decode(s3.objects.get(key))).toBe("hello")
      expect(s3.meta.get(key)!.contentType).toBe("text/plain")
      const response = await fetch(await presignS3(credentials, { method: "GET", key, expiresIn: 60 }))
      expect(response.status).toBe(200)
      expect(await response.text()).toBe("hello")
    })

    test("a PUT with another content-type, a tampered URL, another method and a wrong secret are refused 403", async () => {
      const put = await presignS3(credentials, { method: "PUT", key: "typed", expiresIn: 60, contentType: "image/png" })
      expect(
        await refused(await fetch(put, { method: "PUT", body: "x", headers: { "content-type": "text/html" } })),
      ).toEqual(mismatch)
      const get = await presignS3(credentials, { method: "GET", key: "typed", expiresIn: 60 })
      expect(await refused(await fetch(get.replace("X-Amz-Expires=60", "X-Amz-Expires=600")))).toEqual(mismatch)
      expect(await refused(await fetch(get.replace("/test/typed", "/test/other")))).toEqual(mismatch)
      expect(await refused(await fetch(get, { method: "DELETE" }))).toEqual(mismatch)
      expect(
        await refused(
          await fetch(
            await presignS3(
              { ...credentials, secretAccessKey: "wrong" },
              { method: "GET", key: "typed", expiresIn: 60 },
            ),
          ),
        ),
      ).toEqual(mismatch)
      expect(s3.objects.has("typed")).toBe(false)
    })

    test("query names where one is a prefix of another are signed in S3's order, name then value, by both signers", async () => {
      expect((await fetch(await signS3Request(credentials, { method: "PUT", key: "q", body: "x" }))).status).toBe(200)
      const query = { a: "2", "a-b": "1", "response-content-type": "text/plain" }
      expect(
        (await fetch(await presignS3(credentials, { method: "GET", key: "q", expiresIn: 60, query }))).status,
      ).toBe(200)
      expect((await fetch(await signS3Request(credentials, { method: "GET", key: "q", query }))).status).toBe(200)
    })

    test("the fake builds the canonical URI from the decoded path, so a path signed with a raw sub-delim is refused", async () => {
      const signed = async (path: string) => {
        const url = new URL(`${s3.endpoint}${path}`)
        const headers = new Headers({ "x-amz-content-sha256": await sha256Hex("") })
        const authorization = await signV4({
          method: "GET",
          url,
          headers,
          payloadHash: await sha256Hex(""),
          region: "us-east-1",
          service: "s3",
          accessKeyId: "k",
          secretAccessKey: "s",
          date: new Date(),
        })
        headers.set("authorization", authorization)
        return fetch(url, { headers })
      }
      expect(await refused(await signed("/test/x!y"))).toEqual(mismatch)
      expect(await refused(await signed("/test/x%21y"))).toEqual([
        404,
        ["NoSuchKey", "The specified key does not exist."],
      ])
    })

    test("a URL past expiresIn is refused 403 AccessDenied on the fake's clock", async () => {
      expect((await fetch(await signS3Request(credentials, { method: "PUT", key: "old", body: "x" }))).status).toBe(200)
      const get = await presignS3(credentials, { method: "GET", key: "old", expiresIn: 60 })
      // X-Amz-Date is whole seconds, so the window starts up to a second before the call.
      const signedAt = Date.parse(
        new URL(get).searchParams
          .get("X-Amz-Date")!
          .replace(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/, "$1-$2-$3T$4:$5:$6Z"),
      )
      try {
        s3.control.now = () => signedAt + 59_000
        expect((await fetch(get)).status).toBe(200)
        s3.control.now = () => signedAt + 61_000
        expect(await refused(await fetch(get))).toEqual([403, ["AccessDenied", "Request has expired"]])
      } finally {
        s3.control.now = () => Date.now()
      }
    })

    test("an UploadPart URL carries partNumber and uploadId and its signed content-length refuses a part of another size", async () => {
      const created = await fetch(
        await signS3Request(credentials, { method: "POST", key: "big.bin", query: { uploads: "" } }),
      )
      const uploadId = /<UploadId>([^<]*)<\/UploadId>/.exec(await created.text())![1]!.replace(/&amp;/g, "&")
      const part = await presignS3(credentials, {
        method: "PUT",
        key: "big.bin",
        expiresIn: 60,
        contentLength: 5,
        query: { partNumber: "1", uploadId },
      })
      expect(await refused(await fetch(part, { method: "PUT", body: "123456" }))).toEqual(mismatch)
      const stored = await fetch(part, { method: "PUT", body: "12345" })
      expect(stored.status).toBe(200)
      expect(stored.headers.get("etag")).toMatch(/^"[0-9a-f]{32}"$/)
      expect(s3.uploads.get(uploadId)!.parts.get(1)!.length).toBe(5)
    })
  })
})
