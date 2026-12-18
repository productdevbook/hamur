import { afterAll } from "bun:test"

/**
 * The URL of a new, empty database on the server of `url`, made on the first call and dropped after the test file. The files of one
 * run share the server and run in parallel, so two that create the same tables need one each.
 */
export function ownDatabase(url: string | undefined, name: string): () => Promise<string> {
  let made: Promise<string> | undefined
  const admin = async (...statements: string[]) => {
    await using sql = new Bun.SQL({ url: url!, max: 1 })
    for (const statement of statements) await sql.unsafe(statement)
  }
  const drop = `drop database if exists ${name}`
  afterAll(async () => {
    if (made) await made.then(() => admin(drop))
  })
  return () =>
    (made ??= admin(drop, `create database ${name}`).then(() => {
      const own = new URL(url!)
      own.pathname = `/${name}`
      return own.href
    }))
}
