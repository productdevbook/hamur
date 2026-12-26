import { expect, test } from "bun:test"
import * as internal from "hamur/server/internal"
import type { HamurPurpose, TarHeader } from "hamur/server/internal"
import { readEnv, setEnvValues } from "../runtime/env.ts"
import { createEvent } from "./event.ts"
import { memoryDriver } from "./storage/drivers/memory.ts"
import { mountConfigured, mountStorage, unmountStorage } from "./storage/index.ts"

test("hamur/server/internal exports exactly BASE_TENANT, DiagnosticError, absoluteUrl, accessRuleOf, allowedPaths, appAccessRuleOf, appAnswers, assertStaticRead, attemptQueued, cacheFork, callerOf, canAs, cdata, cdnPurgeState, clearMemo, configuredHost, createSqlFragment, createTableSource, declaresAction, defaultCallKeys, derivedCode, diagnostic, encodeWebp, envValue, escapeXml, exifOrientation, expireTags, explainAs, fetchS3, forgetTenantHosts, formatLinkFindings, fromBase64Url, hasPlatformFiles, hostProblem, identityOf, isCacheFork, isEnvRef, isPrerender, leasedDriver, leaveCache, listedRequestHost, listedTenantId, memoized, namedDriver, originCheckPasses, ownRequestURL, paxRecords, perCaller, pinnedFetch, prepareEnqueue, presenceMembers, privateAddress, publicOrigin, publishTopic, purgeCdn, readImageMeta, readSecret, reasonPhrase, refusedKeyText, replaceFile, requestHeaders, requireFileAccess, resolveUrl, sameRequestOrigin, sealFor, servesTenants, setQueueSender, sha256Hex, signV4, signatureOf, slashForm, sourceAnswers, sqlFragment, storageMountDriver, storageMounts, tarHeader, tasksReady, tenantAnswerLife, tenantKey, timingSafeEqual, toBase64Url, unownedRequestHost, unsealFor, urlProblem, useOwnedSession, watchDecisions, withIdentity and the types HamurPurpose and TarHeader", () => {
  expect(Object.keys(internal).sort()).toEqual([
    "BASE_TENANT",
    "DiagnosticError",
    "absoluteUrl",
    "accessRuleOf",
    "allowedPaths",
    "appAccessRuleOf",
    "appAnswers",
    "assertStaticRead",
    "attemptQueued",
    "cacheFork",
    "callerOf",
    "canAs",
    "cdata",
    "cdnPurgeState",
    "clearMemo",
    "configuredHost",
    "createSqlFragment",
    "createTableSource",
    "declaresAction",
    "defaultCallKeys",
    "derivedCode",
    "diagnostic",
    "encodeWebp",
    "envValue",
    "escapeXml",
    "exifOrientation",
    "expireTags",
    "explainAs",
    "fetchS3",
    "forgetTenantHosts",
    "formatLinkFindings",
    "fromBase64Url",
    "hasPlatformFiles",
    "hostProblem",
    "identityOf",
    "isCacheFork",
    "isEnvRef",
    "isPrerender",
    "leasedDriver",
    "leaveCache",
    "listedRequestHost",
    "listedTenantId",
    "memoized",
    "namedDriver",
    "originCheckPasses",
    "ownRequestURL",
    "paxRecords",
    "perCaller",
    "pinnedFetch",
    "prepareEnqueue",
    "presenceMembers",
    "privateAddress",
    "publicOrigin",
    "publishTopic",
    "purgeCdn",
    "readImageMeta",
    "readSecret",
    "reasonPhrase",
    "refusedKeyText",
    "replaceFile",
    "requestHeaders",
    "requireFileAccess",
    "resolveUrl",
    "sameRequestOrigin",
    "sealFor",
    "servesTenants",
    "setQueueSender",
    "sha256Hex",
    "signV4",
    "signatureOf",
    "slashForm",
    "sourceAnswers",
    "sqlFragment",
    "storageMountDriver",
    "storageMounts",
    "tarHeader",
    "tasksReady",
    "tenantAnswerLife",
    "tenantKey",
    "timingSafeEqual",
    "toBase64Url",
    "unownedRequestHost",
    "unsealFor",
    "urlProblem",
    "useOwnedSession",
    "watchDecisions",
    "withIdentity",
  ])
  const header: TarHeader = { type: "0", size: 0, path: "a" }
  expect(header.path).toBe("a")
  const reserved: HamurPurpose = "hamur-oauth"
  // @ts-expect-error an app purpose is not a HamurPurpose
  const app: HamurPurpose = "app-x"
  expect<string[]>([reserved, app]).toEqual(["hamur-oauth", "app-x"])
})

test("envValue and readSecret keep the text of an entry without a schema, so a 19-digit id is not rounded", () => {
  const { envValue, isEnvRef, readSecret } = internal
  setEnvValues(readEnv({}, ["DISCORD_CLIENT_ID", "FLAG"], { DISCORD_CLIENT_ID: "1234567890123456789", FLAG: "12" }))
  try {
    expect(envValue("DISCORD_CLIENT_ID")).toBe("1234567890123456789")
    expect(envValue("FLAG")).toBe("12")
    expect(envValue("MISSING")).toBeUndefined()
    expect(isEnvRef({ "~env": "FLAG" })).toBe(true)
    expect(readSecret({ "~env": "DISCORD_CLIENT_ID" }, "oauthDiscord clientId")).toBe("1234567890123456789")
  } finally {
    setEnvValues({})
  }
})

test("listedRequestHost is true only for a host a server.allowedHosts list names; the default true and no list name none", () => {
  const { listedRequestHost } = internal
  const at = (allowedHosts?: string[] | true) =>
    createEvent(new Request("https://app.example/"), allowedHosts === undefined ? {} : { allowedHosts })
  expect(listedRequestHost(at([".example.com", "app.example"]), "app.example")).toBe(true)
  expect(listedRequestHost(at([".example.com"]), "a.example.com")).toBe(true)
  expect(listedRequestHost(at([".example.com"]), "evil.example")).toBe(false)
  expect(listedRequestHost(at(true), "app.example")).toBe(false)
  expect(listedRequestHost(at(), "app.example")).toBe(false)
})

test("listedRequestHost is true for the public origin's host name, with or without an allowedHosts list", () => {
  const { listedRequestHost } = internal
  const at = (allowedHosts?: string[] | true) =>
    createEvent(new Request("http://127.0.0.1:3000/"), {
      origin: "https://example.com",
      ...(allowedHosts === undefined ? {} : { allowedHosts }),
    })
  expect(listedRequestHost(at(), "example.com")).toBe(true)
  expect(listedRequestHost(at(true), "example.com")).toBe(true)
  expect(listedRequestHost(at(["other.test"]), "example.com")).toBe(true)
  expect(listedRequestHost(at(), "127.0.0.1")).toBe(false)
  expect(listedRequestHost(at(), "evil.example.com")).toBe(false)
})

test("storageMountDriver names the driver a mount writes through, whether encrypt seals it and whether it drops live entries; undefined without a mount", async () => {
  const { storageMountDriver } = internal
  await unmountStorage("c437-mount")
  expect(await storageMountDriver("c437-mount")).toBeUndefined()
  mountStorage("c437-mount", memoryDriver())
  expect(await storageMountDriver("c437-mount")).toEqual({ driver: "memory", encrypt: false })
  for (const cap of [{ max: 1 }, { maxBytes: 100 }]) {
    mountStorage("c437-mount", memoryDriver(cap))
    expect(await storageMountDriver("c437-mount")).toEqual({ driver: "memory", encrypt: false, evicts: true })
  }
  mountStorage("c437-mount", { ...memoryDriver() })
  expect(await storageMountDriver("c437-mount")).toEqual({ driver: "custom", encrypt: false })
  setEnvValues({ C437_KEY: "k".repeat(32) })
  try {
    mountConfigured("c437-mount", { encrypt: { "~env": "C437_KEY" } }, () => memoryDriver())
    expect(await storageMountDriver("c437-mount")).toEqual({ driver: "memory", encrypt: true })
  } finally {
    setEnvValues({})
    await unmountStorage("c437-mount")
  }
})

test("storageMounts lists the live mounts, sorted, and drops one once it is unmounted", async () => {
  const { storageMounts } = internal
  mountStorage("c864-b", memoryDriver())
  mountStorage("c864-a", memoryDriver())
  try {
    const names = storageMounts().filter((name) => name.startsWith("c864-"))
    expect(names).toEqual(["c864-a", "c864-b"])
  } finally {
    await unmountStorage("c864-a")
  }
  expect(storageMounts().filter((name) => name.startsWith("c864-"))).toEqual(["c864-b"])
  await unmountStorage("c864-b")
})
