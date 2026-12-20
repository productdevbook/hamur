import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import type { ContentEntry } from "@hamur/content"
import type { MdNode, MdRoot } from "hamur/markdown"
import { CrdtDocument, type CrdtOp, type CrdtVersion } from "hamur/markdown/internal"
import openBunSql from "../../../db/src/connectors/bun-sql.ts"
import openBunSqlite from "../../../db/src/connectors/bun-sqlite.ts"
import openD1 from "../../../db/src/connectors/d1.ts"
import { fakeD1 } from "../../../db/src/connectors/d1-fake.ts"
import type { Connector } from "../../../db/src/runtime/connector.ts"
import { createDatabase } from "../../../db/src/runtime/database.ts"
import { migrate, type Migration } from "../../../db/src/runtime/migrate.ts"
import type { Database, Dialect, SqlValue } from "../../../db/src/types.ts"
import { ownDatabase } from "../../../../tests/utils/own-database.ts"
import { MIGRATIONS_DIR } from "../build/migrations.ts"
import { bodyOf, documentFrom, isSameBody } from "../shared-body.ts"
import { readEntry } from "./admin/entries.ts"
import { createEntry, deleteEntry, dropEdit, restoreEntry, trashEntry, updateEntry, type Writer } from "./publish.ts"
import { listRevisions } from "./revisions.ts"
import { freeSite, openTyping, rowsAfter, senderOf, TYPING_MAX } from "./typing.ts"

const body = (...texts: string[]): MdRoot => ["root", {}, ...texts.map((text): MdNode => ["p", {}, text])]
const FILE = {
  id: "intro",
  stem: "intro",
  extension: "md",
  path: "/intro",
  title: "Intro",
  body: body("From the file"),
}
const nobodyElse = async () => true
const somebodyElse = async () => false

const failure = (promise: Promise<unknown>) =>
  promise.then(
    () => undefined,
    (error: { status?: number; message: string }) => [error.status, error.message],
  )

async function migrationsOf(dialect: Dialect): Promise<Migration[]> {
  const dir = join(MIGRATIONS_DIR, dialect)
  return Promise.all(
    (await readdir(dir)).sort().map(async (file) => {
      const [, id, name] = /^(\d+)_(\w+)\.sql$/.exec(file)!
      return { id: id!, name: name!, file, sql: await Bun.file(join(dir, file)).text(), checksum: file }
    }),
  )
}

type Typing = Awaited<ReturnType<typeof openTyping>>

/** The document of `typing` as the tab `site` has it. */
function opened({ rows: [first, ...rest] }: Typing, site: string): CrdtDocument {
  const document = new CrdtDocument(site)
  document.apply(documentFrom(first!.changes as MdRoot))
  for (const { changes } of rest) document.apply(changes as CrdtOp[])
  return document
}

/** Types `text` at the end of the paragraph `index`. */
const type = (document: CrdtDocument, index: number, text: string): CrdtOp[] =>
  document.edit((draft) => {
    const { id, text: spans } = draft.blocks()[index]!
    draft.type(id, spans.map((span) => span.text ?? "*").join("").length, [{ text, marks: {} }])
  }).ops

function suite(
  name: string,
  dialect: Dialect,
  open: () => Connector | Promise<Connector>,
  { skip, exec }: { skip?: string; exec?: boolean } = {},
) {
  describe.skipIf(skip !== undefined)(skip ? `${name} (skipped: ${skip})` : name, () => {
    let db: Database
    let tenant = ""
    let seq = 0
    let file = FILE
    const writer = (user = "ada"): Writer => ({ db, tenant, user, now: new Date(), announce: async () => {} })
    const files = async () => [file] as unknown as ContentEntry[]
    const mixed = (): Writer => ({ ...writer(), mixed: { maxRows: 100, files } })
    const drop = async () => {
      const tables = (await migrationsOf(dialect)).flatMap(({ sql }) =>
        [...sql.matchAll(/^create table (\w+)/gm)].map((match) => match[1]!),
      )
      for (const table of [...tables, "_hamur_migrations"]) await db.exec(`drop table if exists ${table}`)
    }

    beforeAll(async () => {
      db = createDatabase("default", dialect, open)
      if (dialect !== "sqlite") await drop()
      const made = await migrationsOf(dialect)
      if (exec) for (const one of made) await db.exec(one.sql)
      else await migrate(db, made)
    })
    afterAll(async () => {
      if (dialect !== "sqlite") await drop()
      await db.close()
    })
    beforeEach(async () => {
      tenant = `t${++seq}`
      file = FILE
      for (const user of ["ada", "bob", "cy"])
        await db.run`insert into cms_memberships (tenant_id, user_id, role, created_at) values (${tenant}, ${user}, 'editor', ${new Date()})`
      await createEntry(writer(), "posts", { id: "a", path: "/a", data: { title: "A" }, body: body("one", "two") })
    })

    const entry = (collection: string, id: string) => ({ tenant, collection, id })
    const read = async (collection = "posts", id = "a") => {
      const found = (await readEntry(db, tenant, collection, id, collection === "docs" ? await files() : undefined))!
      return { version: found.version, body: found.entry.body }
    }
    const openAs = async (
      user: string,
      {
        collection = "posts",
        id = "a",
        isAlone = somebodyElse,
        doc,
      }: { collection?: string; id?: string; isAlone?: () => Promise<boolean>; doc?: string } = {},
    ) => {
      const typing = await openTyping(db, entry(collection, id), await read(collection, id), isAlone, doc)
      return { typing, document: opened(typing, freeSite(typing, await senderOf(user, `tab-of-${user}`))) }
    }
    const rows = async (collection = "posts", id = "a") =>
      (
        await db.sql<{
          version: number | string
          doc: string
        }>`select version, doc from cms_typing where tenant_id = ${tenant} and collection = ${collection} and entry_id = ${id} order by version`
      ).map(({ version, doc }) => [Number(version), doc])
    /** The stored body is what the stored rows give, and says `texts`. */
    const says = async (...texts: string[]) => {
      const stored = await read()
      const now = (stored.body ?? body()) as MdRoot
      expect(isSameBody(now, body(...texts))).toBe(true)
      const before = await rows()
      const { typing, document } = await openAs("cy")
      expect(isSameBody(bodyOf(document), now)).toBe(true)
      expect(await rows()).toEqual(before)
      return typing
    }

    test("two that ask for the document at once read one, which starts with the stored body", async () => {
      const opens = await Promise.all([openAs("ada"), openAs("bob"), openAs("cy")])
      expect(new Set(opens.map(({ typing }) => typing.doc)).size).toBe(1)
      expect(opens[0]!.typing.rows).toEqual([{ version: 1, changes: body("one", "two") }])
      expect(await rows()).toHaveLength(1)
    })

    test("one who read no document while another made one reads that one", async () => {
      const first: string[] = []
      const late = {
        ...db,
        sql: (async (strings: TemplateStringsArray, ...values: SqlValue[]) => {
          const found = await db.sql(strings, ...values)
          if (!first.length) first.push((await openAs("ada")).typing.doc)
          return found
        }) as unknown as Database["sql"],
      }
      const { doc } = await openTyping(late, entry("posts", "a"), await read(), somebodyElse)
      expect([doc]).toEqual(first)
      expect(await rows()).toEqual([[1, doc]])
    })

    test("a save has the changes of two, its version adds them, and the log names who else wrote them", async () => {
      const [ada, bob] = [await openAs("ada"), await openAs("bob")]
      const { doc } = ada.typing
      const own = type(ada.document, 0, " by ada")
      const others = type(bob.document, 1, " by bob")
      expect(
        await updateEntry(writer(), "posts", "a", { version: 1, typing: { doc, changes: [...others, ...own] } }),
      ).toEqual({
        version: 2,
      })
      const typing = await says("one by ada", "two by bob")
      expect(rowsAfter(typing, doc, 1).map(({ version }) => version)).toEqual([2])
      expect(rowsAfter(typing, "another", 1)).toHaveLength(2)
      const late = type(bob.document, 1, "!")
      const repeated = { doc, changes: [...others, ...late] }
      expect(await updateEntry(writer("bob"), "posts", "a", { version: 2, typing: repeated })).toEqual({ version: 3 })
      await says("one by ada", "two by bob!")
      const { items } = await listRevisions(db, { tenant, collection: "posts", id: "a" })
      expect(items.map(({ version, author, with: others }) => [version, author, others])).toEqual([
        [3, "bob", undefined],
        [2, "ada", ["bob"]],
        [1, "ada", undefined],
      ])
    })

    test("a save of the same version as another is refused, and its changes go in at the next", async () => {
      const [ada, bob] = [await openAs("ada"), await openAs("bob")]
      const { doc } = ada.typing
      const own = { doc, changes: type(ada.document, 0, "!") }
      await updateEntry(writer("bob"), "posts", "a", {
        version: 1,
        typing: { doc, changes: type(bob.document, 0, "?") },
      })
      expect(await failure(updateEntry(writer(), "posts", "a", { version: 1, typing: own }))).toEqual([
        409,
        "This entry changed since you opened it (version 1, now 2). Reload to see the changes.",
      ])
      await updateEntry(writer(), "posts", "a", { version: 2, typing: own })
      const { body: both } = await read()
      expect([JSON.stringify(body("one!?", "two")), JSON.stringify(body("one?!", "two"))]).toContain(
        JSON.stringify(both),
      )
    })

    test("two saves at once store one, body and changes together", async () => {
      const [ada, bob] = [await openAs("ada"), await openAs("bob")]
      const { doc } = ada.typing
      const [first, second] = [type(ada.document, 0, "!"), type(bob.document, 1, "?")]
      const saves = await Promise.all([
        failure(updateEntry(writer(), "posts", "a", { version: 1, typing: { doc, changes: first } })),
        failure(updateEntry(writer("bob"), "posts", "a", { version: 1, typing: { doc, changes: second } })),
      ])
      expect(saves.filter((refused) => refused?.[0] === 409)).toHaveLength(1)
      await says(...(saves[0] ? ["one", "two?"] : ["one!", "two"]))
    })

    test("a save that sends a body adds the difference, and what was typed before it goes in after it", async () => {
      const ada = await openAs("ada")
      const { doc } = ada.typing
      const changes = type(ada.document, 0, " typed")
      await updateEntry(writer("bob"), "posts", "a", { version: 1, body: body("one", "two of the API", "three") })
      expect(await rows()).toEqual([
        [1, doc],
        [2, doc],
      ])
      const typing = await says("one", "two of the API", "three")
      expect((typing.rows[1]!.changes as CrdtOp[]).every(({ s }) => s === "v2")).toBe(true)
      await updateEntry(writer(), "posts", "a", { version: 2, typing: { doc, changes } })
      await says("one typed", "two of the API", "three")
      await updateEntry(writer(), "posts", "a", { version: 3, body: body("one", "two"), revision: 1 })
      await says("one", "two")
      await updateEntry(writer(), "posts", "a", { version: 4, body: null })
      await says()
    })

    test("a save of other fields leaves the rows, and one without rows makes none", async () => {
      await updateEntry(writer(), "posts", "a", { version: 1, body: body("new") })
      expect(await rows()).toEqual([])
      const { typing } = await openAs("ada")
      await updateEntry(writer(), "posts", "a", { version: 2, data: { title: "B" } })
      await updateEntry(writer(), "posts", "a", { version: 3, typing: { doc: typing.doc, changes: [] } })
      expect(await rows()).toEqual([[2, typing.doc]])
      await says("new")
    })

    test("a long document starts anew when its entry is opened by one alone, and refuses the changes of the one before", async () => {
      const { typing, document } = await openAs("ada")
      const { doc } = typing
      const { ops: changes } = document.edit((draft) =>
        draft.set(draft.blocks()[0]!.id, { note: "x".repeat(TYPING_MAX) }),
      )
      await updateEntry(writer(), "posts", "a", { version: 1, typing: { doc, changes } })
      expect((await openAs("bob")).typing.doc).toBe(doc)
      expect((await openAs("ada", { isAlone: nobodyElse, doc })).typing.doc).toBe(doc)
      const anew = (await openAs("bob", { isAlone: nobodyElse })).typing
      expect(anew.doc).not.toBe(doc)
      expect(anew.rows.map(({ version }) => version)).toEqual([2])
      expect(await rows()).toEqual([[2, anew.doc]])
      const late = { version: 2, typing: { doc, changes: type(document, 1, "!") } }
      expect(await failure(updateEntry(writer(), "posts", "a", late))).toEqual([
        409,
        "The body of posts/a was started anew since you opened it",
      ])
    })

    test("changes the document has no room for are refused before they are made, and store nothing", async () => {
      const { typing, document } = await openAs("ada")
      const { doc } = typing
      const refused = (changes: unknown[]) =>
        failure(updateEntry(writer(), "posts", "a", { version: 1, typing: { doc, changes } }))
      const [first] = type(document, 0, "!")
      const full = [413, expect.stringMatching(/^This body holds too many changes/)]
      expect(await refused([{ ...first!, k: "cut", r: [["0", 1, 9_999_999]] }])).toEqual(full)
      const cuts = Array.from({ length: 11 }, (_, index) => ({
        ...first!,
        l: first!.l + index,
        p: index ? first!.l + index : 0,
      }))
      const ranges = Array.from({ length: 100 }, () => ["0", 1, 5000])
      expect(await refused(cuts.map((one) => ({ ...one, k: "cut", r: ranges })))).toEqual(full)
      const starts = Array.from({ length: 60_000 }, () => ({ start: {} }))
      const wide = { ...first!, u: starts }
      expect(await refused([wide, { ...wide, l: wide.l + 60_000, p: wide.l + 60_000 }])).toEqual(full)
      const own = (await openAs("ada")).document
      const { ops } = own.fork(`${own.site}1`).edit((draft) => {
        const table = draft.frame({ kind: "table" }, "")
        const after = draft.blocks()[0]!.id
        const cells = (count: number) => {
          const row = draft.frame({ kind: "row" }, table)
          draft.add(
            after,
            Array.from({ length: count }, () => ({
              attrs: { kind: "cell" },
              in: row,
              text: [{ text: "x", marks: {} }],
            })),
          )
        }
        for (let row = 0; row < 250; row++) cells(1)
        cells(250)
      })
      own.apply(ops)
      expect(own.waiting).toBe(0)
      expect(await refused(own.since({ "0": own.version["0"]! }))).toEqual([
        413,
        "The tables of posts/a would have more than 50000 cells",
      ])
      expect((await read()).version).toBe(1)
      expect(await rows()).toHaveLength(1)
    })

    test("saves of a whole body end the document once its changes are longer than one is read with", async () => {
      await openAs("ada")
      const save = (version: number) => {
        const title = String(version).repeat(1_700_000)
        return updateEntry(writer(), "posts", "a", { version, body: ["root", {}, ["p", { title }, "one"]] })
      }
      for (let version = 1; version < 5; version++) await save(version)
      expect(await rows()).toHaveLength(5)
      await save(5)
      expect(await rows()).toEqual([])
    })

    test("a block the entry came with is taken again when an undo brings it back after a save", async () => {
      const intro = { collection: "docs", id: "intro" }
      file = { ...FILE, body: ["root", {}, ["html", {}, "<b>old</b>"], ["p", {}, "text"]] }
      const { typing, document } = await openAs("ada", intro)
      const { doc } = typing
      const sent = (since: CrdtVersion) => ({ typing: { doc, changes: document.since(since) } })
      const { version } = document
      const { step } = document.edit((draft) => draft.remove(draft.blocks()[0]!.id))
      await updateEntry(mixed(), "docs", "intro", { version: 0, ...sent(version) })
      expect((await read("docs", "intro")).body).toEqual(body("text"))
      const saved = document.version
      document.undo(step)
      await updateEntry(mixed(), "docs", "intro", { version: 1, ...sent(saved) })
      expect((await read("docs", "intro")).body).toEqual(file.body)
    })

    test("a document of another form is not read: the body starts one anew", async () => {
      const { typing, document } = await openAs("ada")
      const stored = async () =>
        (await db.sql<{ form: number | string }>`select form from cms_typing where tenant_id = ${tenant}`).map(
          ({ form }) => Number(form),
        )
      expect(await stored()).toEqual([1])
      await db.run`update cms_typing set form = 2 where tenant_id = ${tenant}`
      const anew = (await openAs("bob")).typing
      expect(anew.doc).not.toBe(typing.doc)
      expect(await stored()).toEqual([1])
      const late = { version: 1, typing: { doc: typing.doc, changes: type(document, 0, "!") } }
      expect((await failure(updateEntry(writer(), "posts", "a", late)))?.[0]).toBe(409)
    })

    test("changes that are none, of the server's own sites or out of turn are refused and store nothing", async () => {
      const { typing, document } = await openAs("ada")
      const { doc } = typing
      const [first, second] = [type(document, 0, "!"), type(document, 0, "?")]
      const refused = (changes: unknown[]) =>
        failure(updateEntry(writer(), "posts", "a", { version: 1, typing: { doc, changes } }))
      const none = [400, "typing.changes hold something that is no change"]
      expect(await refused([1])).toEqual(none)
      expect(await refused([{ ...first[0]!, k: "other" }])).toEqual(none)
      for (const s of ["0", "v2", "ada.tab-of-ada.0", `${document.site}000000000`])
        expect(await refused([{ ...first[0]!, s }])).toEqual(none)
      expect(await refused(second)).toEqual([400, "typing.changes follow changes this entry does not have"])
      expect((await read()).version).toBe(1)
      expect(await rows()).toHaveLength(1)
      expect(
        await failure(openTyping(db, entry("posts", "a"), { version: 4, body: body("other") }, nobodyElse)),
      ).toEqual([409, "This entry changed since you opened it (version 4, now 1). Reload to see the changes."])
    })

    test("the document of a file entry starts with the file at version 0, ends when a deploy changes the file, and goes with the edit", async () => {
      const intro = { collection: "docs", id: "intro" }
      const { typing, document } = await openAs("ada", intro)
      expect(typing.rows).toEqual([{ version: 0, changes: FILE.body }])
      const first = { doc: typing.doc, changes: type(document, 0, "!") }
      expect(await updateEntry(mixed(), "docs", "intro", { version: 0, typing: first })).toMatchObject({ version: 1 })
      expect((await read("docs", "intro")).body).toEqual(body("From the file!"))
      expect(await rows("docs", "intro")).toEqual([
        [0, typing.doc],
        [1, typing.doc],
      ])
      await dropEdit(mixed(), "docs", "intro", { version: 1 })
      expect(await rows("docs", "intro")).toEqual([])

      const again = (await openAs("ada", intro)).typing
      file = { ...FILE, body: body("Deployed") }
      const anew = (await openAs("bob", intro)).typing
      expect(anew.doc).not.toBe(again.doc)
      expect(await rows("docs", "intro")).toEqual([[0, anew.doc]])
      await trashEntry(mixed(), "docs", "intro", { version: 0 })
      expect(await rows("docs", "intro")).toEqual([])
    })

    test("the rows stay in the trash and go with the entry", async () => {
      const { typing, document } = await openAs("ada")
      const changes = type(document, 0, "!")
      await trashEntry(writer(), "posts", "a", { version: 1 })
      const sent = { doc: typing.doc, changes }
      expect(await failure(updateEntry(writer(), "posts", "a", { version: 2, typing: sent }))).toEqual([
        409,
        "posts/a is in the trash; restore it first",
      ])
      await restoreEntry(writer(), "posts", "a", { version: 2 })
      await updateEntry(writer(), "posts", "a", { version: 3, typing: sent })
      await says("one!", "two")
      await trashEntry(writer(), "posts", "a", { version: 4 })
      await deleteEntry(writer(), "posts", "a", { version: 5 })
      expect(await rows()).toEqual([])
    })
  })
}

suite("bun-sqlite", "sqlite", () => openBunSqlite({ name: "default", dialect: "sqlite", path: ":memory:" }))
suite(
  "d1 (fake env.DB over bun:sqlite)",
  "sqlite",
  () => openD1({ name: "default", dialect: "sqlite", binding: "DB" }, async () => ({ DB: fakeD1() })),
  { exec: true },
)
const postgres = process.env.HAMUR_TEST_POSTGRES_URL
const postgresDatabase = ownDatabase(postgres, "hamur_cms_typing")
suite(
  "bun-sql (postgres)",
  "postgres",
  async () => openBunSql({ name: "default", dialect: "postgres", url: await postgresDatabase() }),
  postgres ? {} : { skip: "HAMUR_TEST_POSTGRES_URL is not set" },
)
const mysql = process.env.HAMUR_TEST_MYSQL_URL
const mysqlDatabase = ownDatabase(mysql, "hamur_cms_typing")
suite(
  "bun-sql (mysql)",
  "mysql",
  async () => openBunSql({ name: "default", dialect: "mysql", url: await mysqlDatabase() }),
  mysql ? {} : { skip: "HAMUR_TEST_MYSQL_URL is not set" },
)
