import { expect, test } from "bun:test"
import type { Dialect } from "../types.ts"
import { queriesCheckFile, readQueries, readSqlTables, type QueryCheck } from "./queries.ts"
import { readSchema } from "./schema.ts"

const TICK = "`"

const MIGRATIONS: Record<Dialect, string> = {
  sqlite: `create table todos (id integer primary key, title text not null, done integer not null default 0, note text);
    create table tags (id integer primary key, todo_id integer not null, label text not null);`,
  postgres: `create table todos (id serial primary key, title text not null, done boolean not null default false, note text);
    create table tags (id serial primary key, todo_id integer not null, label text not null);`,
  mysql: `create table todos (id int primary key auto_increment, title varchar(200) not null, done int not null default 0, note text);
    create table tags (id int primary key auto_increment, todo_id int not null, label varchar(50) not null);`,
}

const COUNT: Record<Dialect, string> = { sqlite: "number", postgres: "string", mysql: "number | string" }
const DONE: Record<Dialect, string> = { sqlite: "number", postgres: "boolean", mysql: "number" }

function read(dialect: Dialect, named: string, sql: string, call = "sql"): QueryCheck {
  const schema = readSchema(dialect, [{ file: "0001_init.sql", sql: MIGRATIONS[dialect] }])
  const source = "const rows = await db." + call + "<" + named + ">" + TICK + sql + TICK + "\n"
  const [found, ...rest] = readQueries(source, "server/q.ts", { default: { dialect, schema } })
  expect(rest).toEqual([])
  return found!
}

const reading = (check: QueryCheck) => ("read" in check ? check.read : check.skipped)
const messages = (check: QueryCheck) => ("messages" in check ? check.messages : [check])

for (const dialect of ["sqlite", "postgres", "mysql"] as const) {
  const done = DONE[dialect]
  const count = COUNT[dialect]

  test(dialect + ": a select list, *, t.* and aliases are read; a matching name has no message", () => {
    const row = `{ id: number; title: string; done: ${done}; note: string | null }`
    expect(reading(read(dialect, 'Row<"todos">', "select * from todos"))).toBe(row)
    expect(messages(read(dialect, 'Row<"todos">', "select * from todos"))).toEqual([])
    expect(messages(read(dialect, 'Row<"todos">', "select t.* from todos as t"))).toEqual([])
    expect(
      messages(read(dialect, 'Row<"todos">', "select id, title, done, note from todos t where t.id = ${1}")),
    ).toEqual([])
    expect(reading(read(dialect, "{ key: number; name: string }", "select id as key, title name from todos"))).toBe(
      "{ key: number; name: string }",
    )
    expect(reading(read(dialect, "{ id: number; title: string }", "select distinct id, title from todos"))).toBe(
      "{ id: number; title: string }",
    )
  })

  test(dialect + ": count(*) is not null and has the dialect's bigint type", () => {
    const check = read(dialect, "{ n: " + count + " }", "select count(*) as n from todos")
    expect(reading(check)).toBe("{ n: " + count + " }")
    expect(messages(check)).toEqual([])
    expect(messages(read(dialect, "{ n: number }", "select count(id) as n from todos"))).toEqual(
      dialect === "sqlite" ? [] : ["the query returns n as " + count + ", but { n: number } says number"],
    )
  })

  test(dialect + ": an inner join keeps the types; a left join makes the right table's columns nullable", () => {
    expect(
      reading(
        read(
          dialect,
          "{ id: number; label: string }",
          "select t.id, g.label from todos t inner join tags g on g.todo_id = t.id",
        ),
      ),
    ).toBe("{ id: number; label: string }")
    expect(
      reading(
        read(
          dialect,
          "{ id: number; label: string }",
          "select t.id, g.label from todos t join tags g on g.todo_id = t.id",
        ),
      ),
    ).toBe("{ id: number; label: string }")
    const left = read(
      dialect,
      "{ id: number; label: string }",
      "select t.id, g.label from todos t left outer join tags g on g.todo_id = t.id",
    )
    expect(reading(left)).toBe("{ id: number; label: string | null }")
    expect(messages(left)).toEqual([
      "the query returns label as string | null, but { id: number; label: string } says string",
    ])
  })

  test(dialect + ": returning reads the target table", () => {
    const row = read(dialect, 'Row<"todos">', "insert into todos (title) values (${'a'}) returning *")
    expect(messages(row)).toEqual([])
    expect(reading(read(dialect, "{ id: number }", "update todos set done = ${1} where id = ${2} returning id"))).toBe(
      "{ id: number }",
    )
    expect(reading(read(dialect, "{ id: number }", "delete from todos where id = ${1} returning id", "first"))).toBe(
      "{ id: number }",
    )
    expect(reading(read(dialect, "{ id: number }", "insert into todos (title) values (${'a'})"))).toBe(
      "the statement has no returning clause",
    )
  })

  test(dialect + ": messages for a missing column, an extra column and a wrong type", () => {
    expect(messages(read(dialect, 'Row<"todos">', "select id, title from todos"))).toEqual([
      'the query does not select done, note, which Row<"todos"> names; name the row it returns: Pick<Row<"todos">, "id" | "title">',
    ])
    expect(messages(read(dialect, 'Pick<Row<"todos">, "id">', "select id, title from todos"))).toEqual([
      "the query selects title, which the named row does not have",
    ])
    expect(messages(read(dialect, 'Omit<Row<"todos">, "note">', "select id, title, done from todos"))).toEqual([])
    expect(messages(read(dialect, "{ id: number; title: number }", "select id, title from todos"))).toEqual([
      "the query returns title as string, but { id: number; title: number } says number",
    ])
  })
}

test("a column the query leaves unread is checked by key only", () => {
  const check = read(
    "sqlite",
    "{ id: number; total: number; label: string }",
    "select id, sum(done) as total, lower(title) from todos",
  )
  expect(check).toMatchObject({ read: "{ id: number }", partial: true, messages: [] })
  expect(messages(read("sqlite", "{ id: string }", "select id, sum(done) from todos"))).toEqual([
    "the query returns id as number, but { id: string } says string",
  ])
  expect(messages(read("sqlite", "{ id: number }", "select id, coalesce(note, '') as c from todos"))).toEqual([])
})

test("a query typegen cannot read in full is skipped with its reason", () => {
  const skipped = (sql: string, named = 'Row<"todos">') => reading(read("sqlite", named, sql))
  expect(skipped("select id from (select * from todos) a")).toBe("a subquery in the from clause")
  expect(skipped("with a as (select 1) select * from todos")).toBe("a CTE")
  expect(skipped("select id from todos union select id from todos")).toBe("a compound select")
  expect(skipped("select id from todos right join tags on true")).toBe("right join")
  expect(skipped("select id from todos cross join tags")).toBe("cross join")
  expect(skipped("select id from todos natural join tags")).toBe("natural join")
  expect(skipped("select id from todos, tags")).toBe("a comma join")
  expect(skipped("select a.id, b.id from todos a join todos b on a.id = b.id")).toBe(
    "the result name id is there twice",
  )
  expect(skipped("select id from todos a join tags b on a.id = b.todo_id")).toBe("the column id is in two tables")
  expect(skipped("select ${columns} from todos")).toBe("a ${fragment} in the select list")
  expect(skipped("select id from ${table}")).toBe("a ${fragment} in the from clause")
  expect(skipped("select id from missing")).toBe("table missing is not in the migrations typegen reads")
  expect(skipped("select nothing from todos")).toBe("the column nothing is in no table of the query")
  expect(skipped("select ID from todos")).toBe("the column ID is spelled other than id")
  expect(skipped("select * from todos", 'Row<"nowhere">')).toBe(
    "Row names table nowhere, which the migrations of default do not create",
  )
  expect(skipped("select * from todos", "Todo")).toBe("the type argument is not in a form typegen reads")
  expect(skipped("select * from todos", "{ id: Status }")).toBe("the type of id is not one typegen reads")
  expect(skipped("pragma table_info(todos)")).toBe("the statement is pragma")
})

test("a call without a type argument, without a template or of another name is not a query", () => {
  const schema = readSchema("sqlite", [{ file: "0001_init.sql", sql: MIGRATIONS.sqlite }])
  const source = [
    "db.sql" + TICK + "select 1" + TICK,
    'db.run<Row<"todos">>("select 1")',
    '// db.sql<Row<"todos">>' + TICK + "select 1" + TICK,
    'const text = \'db.first<Row<"todos">>' + TICK + "select 1" + TICK + "'",
    'db.batch<Row<"todos">>' + TICK + "select 1" + TICK,
  ].join("\n")
  expect(readQueries(source, "server/q.ts", { default: { dialect: "sqlite", schema } })).toEqual([])
})

test("the place is the line and column of the method name, and a template inside an interpolation does not end the query", () => {
  const schema = readSchema("sqlite", [{ file: "0001_init.sql", sql: MIGRATIONS.sqlite }])
  const source =
    "\n  const a = await db.first<{ id: number }>" +
    TICK +
    'select id from todos where title = ${"x" + ' +
    TICK +
    "y${1}" +
    TICK +
    "}" +
    TICK +
    "\n"
  const [check] = readQueries(source, "server/q.ts", { default: { dialect: "sqlite", schema } })
  expect(check).toMatchObject({ place: "server/q.ts:2:22", messages: [] })
})

test("a query is read against the connection its Row names, else default, else the only one", () => {
  const sqlite = {
    dialect: "sqlite" as const,
    schema: readSchema("sqlite", [{ file: "a.sql", sql: MIGRATIONS.sqlite }]),
  }
  const pg = {
    dialect: "postgres" as const,
    schema: readSchema("postgres", [
      { file: "a.sql", sql: "create table events (id bigint primary key, at timestamptz not null);" },
    ]),
  }
  const source = 'db.sql<Row<"events", "analytics">>' + TICK + "select * from events" + TICK
  const [check] = readQueries(source, "server/q.ts", { default: sqlite, analytics: pg })
  expect(check).toMatchObject({ read: "{ id: string; at: Date }", messages: [] })
  const only = "db.sql<{ id: string }>" + TICK + "select id from events" + TICK
  expect(readQueries(only, "server/q.ts", { analytics: pg })[0]).toMatchObject({ read: "{ id: string }" })
  expect(readQueries(only, "server/q.ts", { analytics: pg, other: pg })[0]).toEqual({
    place: "server/q.ts:1:4",
    skipped: "the connection of the query is not named",
  })
})

test("the check file counts the queries, writes a call of check for each read and a line for each skipped", () => {
  const schema = readSchema("sqlite", [{ file: "0001_init.sql", sql: MIGRATIONS.sqlite }])
  const source = [
    'db.sql<Row<"todos">>' + TICK + "select id, title from todos" + TICK,
    'db.sql<Row<"todos">>' + TICK + "select * from (select 1) x" + TICK,
  ].join("\n")
  const text = queriesCheckFile(readQueries(source, "server/todos.ts", { default: { dialect: "sqlite", schema } }))
  const lines = text.split("\n")
  expect(lines[0]).toBe("// 1 queries checked, 1 skipped")
  expect(lines.slice(-5)).toEqual([
    "// server/todos.ts:1:4",
    '// the query does not select done, note, which Row<"todos"> names; name the row it returns: Pick<Row<"todos">, "id" | "title">',
    'check<Row<"todos">, { id: number; title: string }>()',
    "// skipped server/todos.ts:2:4: a subquery in the from clause",
    "",
  ])
})

const tables = (sql: string, dialect: Dialect = "sqlite", call = "sql", typed = "") =>
  readSqlTables("await db." + call + typed + TICK + sql + TICK + "\n", dialect).map((found) => found.table)

test("readSqlTables names the tables after from, join, into, update, table, using and truncate", () => {
  expect(tables("select * from todos t join tags on tags.todo_id = t.id")).toEqual(["todos", "tags"])
  expect(tables("insert into todos (title) values (?)")).toEqual(["todos"])
  expect(tables("update todos set done = 1 where id = ?")).toEqual(["todos"])
  expect(tables("delete from todos using tags where tags.todo_id = todos.id")).toEqual(["todos", "tags"])
  expect(tables("create table if not exists cms_audit (id integer)")).toEqual(["cms_audit"])
  expect(tables("drop table if exists cms_audit")).toEqual(["cms_audit"])
  expect(tables("truncate table cms_audit", "postgres")).toEqual(["cms_audit"])
  expect(tables("select * from only cms_audit", "postgres")).toEqual(["cms_audit"])
  expect(tables("select * from public.cms_audit", "postgres")).toEqual(["cms_audit"])
})

test("readSqlTables reads the whole comma list of a from clause and not a column list", () => {
  expect(tables("select * from todos, cms_entries e, (select 1) as s where e.id = 1")).toEqual(["todos", "cms_entries"])
  expect(tables("select cms_id, a, b from todos where cms_flag = 1 order by cms_id")).toEqual(["todos"])
  expect(tables("select * from generate_series(1, 2), cms_entries", "postgres")).toEqual(["cms_entries"])
  expect(tables("select * from (select * from cms_entries) x join tags on x.id = tags.id")).toEqual([
    "cms_entries",
    "tags",
  ])
})

test("readSqlTables does not read the from of a function as a table", () => {
  expect(tables("select extract(year from cms_id) from todos", "postgres")).toEqual(["todos"])
  expect(tables("select substring(note from 2), trim(both 'x' from cms_note) from todos", "postgres")).toEqual([
    "todos",
  ])
  expect(tables("select extract(year from created) from cms_entries", "postgres")).toEqual(["cms_entries"])
})

test("readSqlTables keeps the outer from list after a subquery", () => {
  expect(tables("select * from todos, (select * from tags) x, cms_entries")).toEqual(["todos", "tags", "cms_entries"])
  expect(tables("select * from (select * from tags) x, (select 1 from notes) y join cms_media on 1")).toEqual([
    "tags",
    "notes",
    "cms_media",
  ])
})

test("readSqlTables reads a function, a common table expression and a schema as no table", () => {
  expect(tables("select * from cms_rows(1)", "postgres")).toEqual([])
  expect(tables("select * from cms_schema.cms_fn(1) f join cms_entries e on 1", "postgres")).toEqual(["cms_entries"])
  expect(tables("insert into cms_entries (id) values (1)")).toEqual(["cms_entries"])
  expect(tables("create table cms_audit (id integer)")).toEqual(["cms_audit"])
  expect(tables("with cms_view as (select 1 as id) select * from cms_view")).toEqual([])
  expect(
    tables("with a as (select 1), cms_view(id) as materialized (select 1) select * from a, cms_view", "postgres"),
  ).toEqual([])
  expect(
    tables("with recursive cms_tree as (select 1 union all select n from cms_tree) select * from cms_tree", "postgres"),
  ).toEqual([])
  expect(tables("with cms_entries as (select * from cms_entries) select * from cms_entries")).toEqual(["cms_entries"])
  expect(tables("select * from cms_reporting.todos")).toEqual(["todos"])
  expect(tables("select * from cms_reporting.cms_entries")).toEqual(["cms_entries"])
  expect(tables("select * from todos join tags using (cms_id)")).toEqual(["todos", "tags"])
})

test("readSqlTables reads a table in parentheses", () => {
  expect(tables("select * from (cms_entries)")).toEqual(["cms_entries"])
  expect(tables("select * from ((cms_entries) e join tags t on t.id = e.id)")).toEqual(["cms_entries", "tags"])
  expect(tables("select * from todos, (cms_media) m")).toEqual(["todos", "cms_media"])
  expect(tables("select * from (select 1) x")).toEqual([])
})

test("readSqlTables skips strings, comments and a value that is a bound parameter", () => {
  expect(tables("select 'from cms_entries' as x from todos")).toEqual(["todos"])
  expect(tables("select * from todos -- from cms_entries\n where 1")).toEqual(["todos"])
  expect(tables("select * from todos /* join cms_entries */")).toEqual(["todos"])
  expect(readSqlTables("await db.sql`select * from ${table}`\n", "sqlite")).toEqual([])
  expect(readSqlTables("await db.sql`select * from ${table} join cms_media`\n", "sqlite")).toMatchObject([
    { table: "cms_media" },
  ])
})

test("readSqlTables reads quoted names and every dialect's quoting", () => {
  expect(tables('select * from "cms_entries"', "postgres")).toEqual(["cms_entries"])
  expect(readSqlTables("await db.sql`select * from \\`cms_entries\\``\n", "mysql")).toEqual([
    { line: 1, table: "cms_entries" },
  ])
  expect(tables("select * from [cms_entries]", "sqlite")).toEqual(["cms_entries"])
})

test("readSqlTables reads sql, first and run, with or without a type argument, and no other call", () => {
  expect(tables("select * from cms_entries", "sqlite", "sql")).toEqual(["cms_entries"])
  expect(tables("select * from cms_entries", "sqlite", "first", '<Row<"todos">>')).toEqual(["cms_entries"])
  expect(tables("delete from cms_entries", "sqlite", "run")).toEqual(["cms_entries"])
  expect(tables("select * from cms_entries", "sqlite", "other")).toEqual([])
  expect(readSqlTables("db.exec('select * from cms_entries')", "sqlite")).toEqual([])
})

test("readSqlTables gives the line of the call and skips a template it cannot close", () => {
  const source = "const a = 1\nconst rows = await db.sql`\n  select * from cms_entries\n`\n"
  expect(readSqlTables(source, "sqlite")).toEqual([{ line: 2, table: "cms_entries" }])
  expect(readSqlTables("await db.sql`select * from cms_entries", "sqlite")).toEqual([])
})
