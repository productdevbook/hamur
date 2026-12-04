declare module "pg" {
  export interface QueryResult {
    rows: Record<string, unknown>[]
    rowCount: number | null
  }
  export interface PoolClient {
    query(text: string, values?: unknown[]): Promise<QueryResult>
    release(error?: Error | boolean): void
  }
  export class Pool {
    constructor(config?: { connectionString?: string })
    query(text: string, values?: unknown[]): Promise<QueryResult>
    connect(): Promise<PoolClient>
    end(): Promise<void>
  }
}

declare module "mysql2/promise" {
  export interface ResultSetHeader {
    affectedRows: number
    insertId: number
  }
  export type ExecuteValues = unknown
  export interface RowDataPacket {
    [column: string]: any
  }
  type Result<T> = Promise<[T, unknown]>
  export interface Pool {
    query<T = unknown>(sql: string, values?: unknown[]): Result<T>
    execute<T = unknown>(sql: string, values?: unknown[]): Result<T>
    getConnection(): Promise<PoolConnection>
    end(): Promise<void>
  }
  export interface PoolConnection {
    query<T = unknown>(sql: string, values?: unknown[]): Result<T>
    execute<T = unknown>(sql: string, values?: unknown[]): Result<T>
    release(): void
    destroy(): void
  }
  export function createPool(config: { uri?: string; supportBigNumbers?: boolean }): Pool
}

declare module "mongodb" {
  export class Binary {
    constructor(buffer: Uint8Array)
    readonly buffer: Uint8Array
  }
  interface Collection<T extends { _id: string }> {
    createIndex(spec: Record<string, 1 | -1>, options?: { expireAfterSeconds?: number }): Promise<string>
    findOne(filter: Record<string, unknown>): Promise<T | null>
    find(filter: Record<string, unknown>, options?: { projection?: Record<string, 1 | 0> }): { toArray(): Promise<T[]> }
    replaceOne(
      filter: Record<string, unknown>,
      replacement: Omit<T, "_id">,
      options?: { upsert?: boolean },
    ): Promise<unknown>
    countDocuments(filter: Record<string, unknown>, options?: { limit?: number }): Promise<number>
    deleteOne(filter: Record<string, unknown>): Promise<unknown>
    deleteMany(filter: Record<string, unknown>): Promise<unknown>
  }
  export class MongoClient {
    constructor(url: string)
    db(name: string): { collection<T extends { _id: string }>(name: string): Collection<T> }
    close(): Promise<void>
  }
}

declare module "uploadthing/server" {
  export class UTFile extends Blob {
    constructor(parts: BlobPart[], name: string, options?: { customId?: string })
  }
  export class UTApi {
    constructor(options?: { token?: string })
    uploadFiles(files: Blob): Promise<unknown>
    deleteFiles(
      keys: string[] | string,
      options?: { keyType?: "fileKey" | "customId" },
    ): Promise<{ success: boolean; deletedCount: number }>
    getFileUrls(
      keys: string[] | string,
      options?: { keyType?: "fileKey" | "customId" },
    ): Promise<{ readonly data: readonly { readonly url: string; readonly key: string }[] }>
    listFiles(options?: { limit?: number; offset?: number }): Promise<{
      readonly files: readonly {
        readonly customId: string | null
        readonly status: "Deletion Pending" | "Failed" | "Uploaded" | "Uploading"
      }[]
      readonly hasMore: boolean
    }>
  }
}

declare module "drizzle-orm" {
  export function eq(column: unknown, value: unknown): unknown
}

declare module "drizzle-orm/pg-core" {
  interface Column {
    primaryKey(): Column
    notNull(): Column
    default(value: unknown): Column
  }
  export function pgTable(name: string, columns: Record<string, Column>): Record<string, Column>
  export function integer(name: string): Column
  export function text(name: string): Column
  export function boolean(name: string): Column
}

declare module "drizzle-orm/node-postgres" {
  import type { Pool } from "pg"
  export function drizzle(config: { client: Pool }): {
    select(): { from(table: unknown): { where(condition: unknown): Promise<Record<string, unknown>[]> } }
  }
}
