import type { StorageMount } from "../config/types.ts"
import { STORAGE_PRESETS } from "../presets/index.ts"
import type { AzureBlobDriverOptions } from "../server/storage/drivers/azure-blob.ts"
import type { CloudflareCacheDriverOptions } from "../server/storage/drivers/cloudflare-cache.ts"
import type { CloudflareKvDriverOptions } from "../server/storage/drivers/cloudflare-kv.ts"
import type { CloudflareR2DriverOptions } from "../server/storage/drivers/cloudflare-r2.ts"
import type { FsDriverOptions } from "../server/storage/drivers/fs.ts"
import type { GithubDriverOptions } from "../server/storage/drivers/github.ts"
import type { HttpDriverOptions } from "../server/storage/drivers/http.ts"
import type { MemoryDriverOptions } from "../server/storage/drivers/memory.ts"
import type { NetlifyBlobsDriverOptions } from "../server/storage/drivers/netlify-blobs.ts"
import type { PlanetscaleDriverOptions } from "../server/storage/drivers/planetscale.ts"
import type { RedisDriverOptions } from "../server/storage/drivers/redis.ts"
import type { S3DriverOptions } from "../server/storage/drivers/s3.ts"
import type { SqliteDriverOptions } from "../server/storage/drivers/sqlite.ts"
import type { VercelBlobDriverOptions } from "../server/storage/drivers/vercel-blob.ts"
import type { EnvRef } from "../shared/env-ref.ts"
import { driverFile } from "./built-in.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2477 } from "../shared/diagnostics/server/HAMUR_E2477.ts"
import { HAMUR_E2478 } from "../shared/diagnostics/server/HAMUR_E2478.ts"

type Leaf<T> = [T] extends [string | number | boolean]
  ? T | EnvRef<T>
  : [T] extends [readonly unknown[]]
    ? T
    : [T] extends [object]
      ? { [K in keyof T]: Configured<T[K]> }
      : T

/** An option as the config writes it: each text, number and flag may be `env("NAME")`, read at server start. */
type Configured<T> = undefined extends T ? Leaf<Exclude<T, undefined>> | undefined : Leaf<T>

/** `encrypt` seals the mount's values with the key, or the list of keys, of an `app/env.ts` entry. */
type Encrypt = { encrypt?: EnvRef<string | readonly string[]> }

/** A driver's options as a mount takes them: `env("NAME")` for a text, number or flag, and `encrypt`. */
type MountOptions<O> = Configured<O> & Encrypt

/** The Workers binding is read by the build, which writes it into the wrangler config, so it stays a literal. */
type BindingOptions<O extends { binding: string }> = Configured<Omit<O, "binding">> & Pick<O, "binding"> & Encrypt

function builtIn<O>(name: string, options: O): StorageMount<O> {
  return { driver: driverFile(name), options, presets: [...STORAGE_PRESETS[name]!], builtIn: name }
}

/** An in-process `Map`; `max` caps the entries and `maxBytes` the stored bytes. Runs on every preset. */
export function memory(options: MountOptions<MemoryDriverOptions> = {}) {
  return builtIn("memory", options)
}

/** Files under `base`, resolved from the working directory. Runs on bun, node and static. */
export function fs(options: MountOptions<FsDriverOptions>) {
  return builtIn("fs", options)
}

/** Redis or Valkey at `url`. Runs on bun, node, cloudflare, cloudflare-pages and static. */
export function redis(options: MountOptions<RedisDriverOptions> = {}) {
  return builtIn("redis", options)
}

/** An S3 bucket, or an S3 API such as R2 or MinIO through `endpoint`. Runs on every preset. */
export function s3(options: MountOptions<S3DriverOptions> = {}) {
  return builtIn("s3", options)
}

/** A `bun:sqlite` database at `path`. Runs on bun and static. */
export function sqlite(options: MountOptions<SqliteDriverOptions>) {
  return builtIn("sqlite", options)
}

/** The Workers KV namespace bound as `binding`. Runs on cloudflare and cloudflare-pages. */
export function cloudflareKV(options: BindingOptions<CloudflareKvDriverOptions>) {
  return builtIn("cloudflare-kv", options)
}

/** The R2 bucket bound as `binding`. Runs on cloudflare and cloudflare-pages. */
export function cloudflareR2(options: BindingOptions<CloudflareR2DriverOptions>) {
  return builtIn("cloudflare-r2", options)
}

/** The Workers Cache API, the cache `name` or the default one. Runs on cloudflare and cloudflare-pages. */
export function cloudflareCache(options: MountOptions<CloudflareCacheDriverOptions> = {}) {
  return builtIn("cloudflare-cache", options)
}

/** The Netlify Blobs store `name`. Runs on netlify. */
export function netlifyBlobs(options: MountOptions<NetlifyBlobsDriverOptions>) {
  return builtIn("netlify-blobs", options)
}

/** The Vercel Blob store of the project. Runs on vercel and its Edge Functions. */
export function vercelBlob(options: MountOptions<VercelBlobDriverOptions> = {}) {
  return builtIn("vercel-blob", options)
}

/** The Vercel Runtime Cache of the function's region. Runs on vercel. */
export function vercelRuntimeCache(options: MountOptions<{}> = {}) {
  return builtIn("vercel-runtime-cache", options)
}

/** An Azure Blob Storage container. Runs on every preset. */
export function azureBlob(options: MountOptions<AzureBlobDriverOptions>) {
  return builtIn("azure-blob", options)
}

/** A PlanetScale table over its HTTP API. Runs on every preset. */
export function planetscale(options: MountOptions<PlanetscaleDriverOptions>) {
  return builtIn("planetscale", options)
}

/** Reads fall through `layers` in order and writes go to the first. Runs on every preset; each layer is checked on its own. */
export function overlay(options: { layers: StorageMount[] } & Encrypt) {
  return builtIn("overlay", options)
}

/** Writes are dropped and reads are empty, which turns a mount off. Runs on every preset. */
export function nullDriver(options: MountOptions<{}> = {}) {
  return builtIn("null", options)
}

/** A GitHub repository's files, read only. Runs on every preset. */
export function github(options: MountOptions<GithubDriverOptions>) {
  return builtIn("github", options)
}

/** Another app's storage handler at `base`. Runs on every preset. */
export function http(options: MountOptions<HttpDriverOptions>) {
  return builtIn("http", options)
}

/** What `defineStorageDriver` takes: the driver's file or package and the presets it runs on. */
export interface StorageDriverDefinition {
  /** A package specifier, an absolute path, or a path relative to the config file, whose default export is `(options, mount) => StorageDriver`. */
  driver: string
  /** The presets the driver runs on; a mount on another preset fails the build. */
  presets: readonly string[]
}

/** The mount function `defineStorageDriver` gives: its options may be left out when none is required. */
type MountFunction<O> =
  {} extends MountOptions<O>
    ? (options?: MountOptions<O>) => StorageMount<MountOptions<O>>
    : (options: MountOptions<O>) => StorageMount<MountOptions<O>>

/** The mount function of a driver that is not built in; its options type is the one the config is checked against. */
export function defineStorageDriver<O extends object = {}>({
  driver,
  presets,
}: StorageDriverDefinition): MountFunction<O> {
  if (typeof driver !== "string" || driver === "") throw new DiagnosticError(HAMUR_E2477, {})
  if (!Array.isArray(presets) || !presets.length || !presets.every((preset) => typeof preset === "string"))
    throw new DiagnosticError(HAMUR_E2478, { driver: JSON.stringify(driver) })
  const list = [...presets]
  const mount = (options?: MountOptions<O>): StorageMount<MountOptions<O>> => ({
    driver,
    options: options ?? ({} as MountOptions<O>),
    presets: [...list],
  })
  return mount
}
