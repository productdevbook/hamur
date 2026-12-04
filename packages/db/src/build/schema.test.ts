import { expect, test } from "bun:test"
import type { Dialect } from "../types.ts"
import { isOptionalOnInsert, readSchema, typeOfColumn, warningsOf, type MigrationSource } from "./schema.ts"

function rows(
  dialect: Dialect,
  ...sql: string[]
): { tables: Record<string, Record<string, string>>; warnings: string[] } {
  const migrations: MigrationSource[] = sql.map((text, i) => ({ file: `000${i + 1}_m.sql`, sql: text }))
  const schema = readSchema(dialect, migrations)
  const tables = Object.fromEntries(
    [...schema.tables.values()].map((table) => [
      table.name,
      Object.fromEntries([...table.columns.values()].map((column) => [column.name, typeOfColumn(column)])),
    ]),
  )
  return { tables, warnings: warningsOf(schema) }
}

test("sqlite: the issue's table, then ADD COLUMN", () => {
  const { tables, warnings } = rows(
    "sqlite",
    "create table todos (id integer primary key, title text not null, done integer);",
    "ALTER TABLE todos ADD COLUMN tag text;",
  )
  expect(tables).toEqual({ todos: { id: "number", title: "string", done: "number | null", tag: "string | null" } })
  expect(warnings).toEqual([])
})

test("sqlite: types by affinity name, blobs, table-level primary key, quoting, comments and strings", () => {
  const { tables, warnings } = rows(
    "sqlite",
    `-- a comment; with a semicolon
    CREATE TABLE IF NOT EXISTS "main"."items" (
      [id] INTEGER NOT NULL, /* block; comment */
      \`name\` VARCHAR(255) DEFAULT 'a;b,c(',
      price REAL, qty NUMERIC, ratio FLOAT, big DOUBLE, bytes BLOB, sku CHAR(4), n BIGINT,
      key text,
      PRIMARY KEY (name),
      UNIQUE (sku)
    ) STRICT;`,
  )
  expect(tables).toEqual({
    items: {
      id: "number",
      name: "string",
      price: "number | null",
      qty: "number | null",
      ratio: "number | null",
      big: "number | null",
      bytes: "Uint8Array | null",
      sku: "string | null",
      n: "number | null",
      key: "string | null",
    },
  })
  expect(warnings).toEqual([])
})

test("sqlite: an unknown or missing type is unknown and warns once, naming file, table and column", () => {
  const { tables, warnings } = rows(
    "sqlite",
    "create table t (a boolean, b, c datetime not null);",
    "alter table t drop column c;",
  )
  expect(tables).toEqual({ t: { a: "unknown", b: "unknown" } })
  expect(warnings).toEqual([
    `0001_m.sql: column "t"."a" has type "boolean", which typegen does not read; Row types it unknown`,
    `0001_m.sql: column "t"."b" has no type; Row types it unknown`,
  ])
})

test("ALTER TABLE DROP COLUMN, RENAME COLUMN, RENAME TO and DROP TABLE are read in order", () => {
  const { tables } = rows(
    "sqlite",
    "create table a (x integer, y text, z text); create table gone (q integer);",
    "alter table a drop column y; alter table a rename column z to w; alter table a rename to b; drop table if exists gone;",
    "alter table b add c integer not null; alter table b rename d to e;",
  )
  expect(tables).toEqual({ b: { x: "number | null", w: "string | null", c: "number" } })
})

test("sqlite: a view, an index and an insert are ignored, a trigger body does not leak", () => {
  const { tables, warnings } = rows(
    "sqlite",
    "create table t (id integer primary key); create index i on t (id); insert into t values (1);\ncreate trigger r after insert on t begin update t set id = id; delete from t; end; create view v as select 1;",
  )
  expect(tables).toEqual({ t: { id: "number" } })
  expect(warnings).toEqual([])
})

test("postgres: the column types, nullability, aliases and serial", () => {
  const { tables, warnings } = rows(
    "postgres",
    `create table public.events (
      id serial primary key, n integer not null, s smallint, r real, d double precision, big bigint, money numeric(10, 2), body text, name varchar(20),
      code char(3), uid uuid not null, ok boolean, at timestamp, tz timestamptz, "on" date, raw bytea, j json, jb jsonb not null,
      at2 timestamp with time zone not null, at3 timestamp(3) without time zone, c2 character varying(5), i8 int8, ident bigint generated always as identity
    );`,
  )
  expect(tables.events).toEqual({
    id: "number",
    n: "number",
    s: "number | null",
    r: "number | null",
    d: "number | null",
    big: "string | null",
    money: "string | null",
    body: "string | null",
    name: "string | null",
    code: "string | null",
    uid: "string",
    ok: "boolean | null",
    at: "Date | null",
    tz: "Date | null",
    on: "Date | null",
    raw: "Uint8Array | null",
    j: "unknown",
    jb: "unknown",
    at2: "Date",
    at3: "Date | null",
    c2: "string | null",
    i8: "string | null",
    ident: "string",
  })
  expect(warnings).toEqual([])
})

test("postgres: unquoted names fold to lower case, quoted ones keep their case; arrays and extension types warn", () => {
  const { tables, warnings } = rows(
    "postgres",
    `create table Todos ("Title" text, Done boolean, tags text[], mail citext); alter table todos add column if not exists done integer;`,
  )
  expect(tables).toEqual({
    todos: { Title: "string | null", done: "boolean | null", tags: "unknown", mail: "unknown" },
  })
  expect(warnings).toEqual([
    `0001_m.sql: column "todos"."tags" has type "text[]", which typegen does not read; Row types it unknown`,
    `0001_m.sql: column "todos"."mail" has type "citext", which typegen does not read; Row types it unknown`,
  ])
})

test("postgres: dollar-quoted bodies and several ALTER actions", () => {
  const { tables } = rows(
    "postgres",
    `create table t (a int, b int, c int);
     create function f() returns void as $body$ begin drop table t; end; $body$ language plpgsql;
     alter table only t drop column a, add column d text not null, rename column b to e;`,
  )
  expect(tables).toEqual({ t: { e: "number | null", c: "number | null", d: "string" } })
})

test("mysql: bigint is number | string, text and blob families, unsigned and charset", () => {
  const { tables, warnings } = rows(
    "mysql",
    `CREATE TABLE \`orders\` (
      \`id\` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      qty INT(11) NOT NULL DEFAULT 0, flag TINYINT(1), price DECIMAL(10,2), note LONGTEXT, title VARCHAR(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
      made DATETIME(3), day DATE, ts TIMESTAMP NULL, pic MEDIUMBLOB, bin VARBINARY(16), meta JSON, kind ENUM('a','b'), big BIGINT,
      PRIMARY KEY (\`id\`), KEY \`idx_qty\` (qty), CONSTRAINT fk FOREIGN KEY (qty) REFERENCES other (id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`,
  )
  expect(tables.orders).toEqual({
    id: "number | string",
    qty: "number",
    flag: "number | null",
    price: "string | null",
    note: "string | null",
    title: "string",
    made: "Date | null",
    day: "Date | null",
    ts: "Date | null",
    pic: "Uint8Array | null",
    bin: "Uint8Array | null",
    meta: "unknown",
    kind: "unknown",
    big: "number | string | null",
  })
  expect(warnings).toEqual([
    `0001_m.sql: column "orders"."kind" has type "enum", which typegen does not read; Row types it unknown`,
  ])
})

test("mysql: a # comment, backslash strings, ADD COLUMN lists and RENAME", () => {
  const { tables } = rows(
    "mysql",
    "create table t (a int default 'it\\'s;'); # note; here\nalter table t add column (b text, c bigint not null), rename column a to z;",
    "alter table t rename to u;",
  )
  expect(tables).toEqual({ u: { z: "number | null", b: "string | null", c: "number | string" } })
})

test("statements that change a column in a way typegen does not read warn; others are ignored", () => {
  const pg = rows(
    "postgres",
    "create table t (a int); alter table t alter column a type text; alter table t alter column a set default 1;",
  )
  expect(pg.warnings).toEqual([`0001_m.sql: ALTER TABLE t ALTER is not read; Row<"t"> may differ from the database`])
  const my = rows("mysql", "create table t (a int); alter table t modify a text;")
  expect(my.warnings).toEqual([`0001_m.sql: ALTER TABLE t MODIFY is not read; Row<"t"> may differ from the database`])
})

test("CREATE TABLE AS and LIKE have no readable columns: warned, no type", () => {
  const { tables, warnings } = rows(
    "postgres",
    "create table a (x int); create table b as select 1; create table c (like a);",
  )
  expect(tables).toEqual({ a: { x: "number | null" }, c: {} })
  expect(warnings).toEqual([
    `0001_m.sql: CREATE TABLE b without a column list is not read; "b" has no Row type`,
    `0001_m.sql: LIKE in table "c" is not read; its columns have no type`,
  ])
})

test("a table created again after DROP TABLE starts clean; IF NOT EXISTS keeps the first", () => {
  const { tables } = rows(
    "sqlite",
    "create table t (a integer); create table if not exists t (b text);",
    "drop table t; create table t (c blob);",
  )
  expect(tables).toEqual({ t: { c: "Uint8Array | null" } })
})

test("a column named key, index, fulltext, spatial or exclude is a column outside mysql", () => {
  const sqlite = rows(
    "sqlite",
    "create table kv (key VARCHAR(64) primary key, index int(4), fulltext varchar(3), spatial text);",
  )
  expect(sqlite.tables.kv).toEqual({
    key: "string | null",
    index: "number | null",
    fulltext: "string | null",
    spatial: "string | null",
  })
  const pg = rows(
    "postgres",
    "create table kv (key varchar(255) primary key, index numeric(10,2), exclude boolean, EXCLUDE USING gist (index WITH =));",
  )
  expect(pg.tables.kv).toEqual({ key: "string", index: "string | null", exclude: "boolean | null" })
  const my = rows(
    "mysql",
    "create table kv (`key` varchar(255) not null, v int, KEY idx_v (v), INDEX (v), FULLTEXT KEY ft (`key`));",
  )
  expect(my.tables.kv).toEqual({ key: "string", v: "number | null" })
})

test("postgres: a dollar-quote tag may hold digits, and its body is not read", () => {
  const { tables } = rows(
    "postgres",
    "create table staging (a int); create function f() returns void as $fn1$ begin delete from staging; drop table if exists staging; end $fn1$ language plpgsql;",
  )
  expect(tables).toEqual({ staging: { a: "number | null" } })
})

test("sqlite: PRIMARY KEY is not null only for INTEGER PRIMARY KEY, STRICT and WITHOUT ROWID tables", () => {
  const { tables } = rows(
    "sqlite",
    "create table a (id text primary key, n int primary key); create table b (k text, v int, primary key (k)); create table c (id integer, primary key (id));",
    "create table d (k text primary key, v int) strict; create table e (k text primary key) without rowid; create table f (k text primary key not null);",
  )
  expect(tables.a).toEqual({ id: "string | null", n: "number | null" })
  expect(tables.b).toEqual({ k: "string | null", v: "number | null" })
  expect(tables.c).toEqual({ id: "number" })
  expect(tables.d).toEqual({ k: "string", v: "number | null" })
  expect(tables.e).toEqual({ k: "string" })
  expect(tables.f).toEqual({ k: "string" })
})

test("mysql: AFTER and FIRST end a column type", () => {
  const { tables, warnings } = rows(
    "mysql",
    "create table t (id int); alter table t add column age int after id, add column z bigint first;",
  )
  expect(tables.t).toEqual({ id: "number | null", age: "number | null", z: "number | string | null" })
  expect(warnings).toEqual([])
})

test("E'' strings and mysql backslash escapes do not desync the tokenizer", () => {
  expect(rows("postgres", "create table t (a text default E'it\\'s; x', b int not null);").tables.t).toEqual({
    a: "string | null",
    b: "number",
  })
  expect(rows("mysql", 'create table t (a varchar(9) default "x\\";y", b int not null);').tables.t).toEqual({
    a: "string | null",
    b: "number",
  })
  expect(rows("mysql", "create table t (a int, b int not null;").warnings).toEqual([
    `0001_m.sql: CREATE TABLE t has unbalanced parentheses and is not read; "t" has no Row type`,
  ])
})

test("a procedure, function or trigger body is one statement and its DDL is not applied", () => {
  const mysql = rows(
    "mysql",
    "create table real_t (x int); create procedure p() begin select 1; drop table real_t; end; create table after_p (y int);",
  )
  expect(Object.keys(mysql.tables)).toEqual(["real_t", "after_p"])
  const delimiter = rows(
    "mysql",
    "create table real_t (x int);\nDELIMITER //\ncreate trigger tr before insert on real_t for each row begin\n  if new.x > 1 then set new.x = 1; end if;\n  drop table real_t;\nend//\nDELIMITER ;\ncreate table after_t (y int);",
  )
  expect(Object.keys(delimiter.tables)).toEqual(["real_t", "after_t"])
  const sqlite = rows(
    "sqlite",
    "create table t (a int); create trigger r after insert on t begin drop table t; end; create table u (b int);",
  )
  expect(Object.keys(sqlite.tables)).toEqual(["t", "u"])
})

test("RENAME TABLE, CREATE OR REPLACE TABLE and a table PRIMARY KEY before its column are read; INHERITS warns", () => {
  const my = rows("mysql", "create table a (x int); create table c (y int); rename table a to b, c to d;")
  expect(Object.keys(my.tables)).toEqual(["b", "d"])
  expect(rows("mysql", "create table t (a int); create or replace table t (b text);").tables).toEqual({
    t: { b: "string | null" },
  })
  expect(rows("postgres", "create table t (primary key (id), id int, n int);").tables.t).toEqual({
    id: "number",
    n: "number | null",
  })
  const pg = rows("postgres", "create table child (c int) inherits (parent);")
  expect(pg.warnings).toEqual([
    `0001_m.sql: CREATE TABLE child INHERITS is not read; the columns of the parent table are missing from Row<"child">`,
  ])
})

test("serial2, serial4, serial8 and float are read", () => {
  expect(rows("postgres", "create table t (a serial2, b serial4, c serial8, d float, e float(10));").tables.t).toEqual({
    a: "number",
    b: "number",
    c: "string",
    d: "number | null",
    e: "number | null",
  })
})

function optional(dialect: Dialect, ...sql: string[]): Record<string, Record<string, boolean>> {
  const schema = readSchema(
    dialect,
    sql.map((text, i) => ({ file: `000${i + 1}_m.sql`, sql: text })),
  )
  return Object.fromEntries(
    [...schema.tables.values()].map((table) => [
      table.name,
      Object.fromEntries(
        [...table.columns.values()].map((column) => [column.name, isOptionalOnInsert(column, dialect)]),
      ),
    ]),
  )
}

test("sqlite: Insert makes nullable, DEFAULT, generated, AUTOINCREMENT and rowid columns optional", () => {
  expect(
    optional(
      "sqlite",
      `create table t (
        id integer primary key autoincrement, title text not null, note text, n integer not null default 0,
        full text generated always as (title || 'x') stored, short text not null as (title) virtual,
        code text not null default ('a,b'), tag text not null
      );
      create table u (a integer not null, b integer not null, primary key (a));
      create table v (id int primary key not null, name text not null);
      create table w (id integer not null, primary key (id)) strict;
      create table x (k text primary key not null);`,
    ),
  ).toEqual({
    t: { id: true, title: false, note: true, n: true, full: true, short: true, code: true, tag: false },
    u: { a: true, b: false },
    v: { id: false, name: false },
    w: { id: true },
    x: { k: false },
  })
})

test("sqlite: a table-level PRIMARY KEY on an INTEGER column is the rowid, optional", () => {
  expect(optional("sqlite", "create table t (id integer, name text not null, primary key (id));")).toEqual({
    t: { id: true, name: false },
  })
})

test("postgres: Insert makes serial, identity, GENERATED, DEFAULT and nullable columns optional", () => {
  expect(
    optional(
      "postgres",
      `create table t (
        id bigserial primary key,
        n integer generated always as identity,
        m integer not null generated by default as identity,
        g integer generated always as (id * 2) stored,
        created timestamptz not null default now(),
        flag boolean not null default (1 > 0),
        title text not null,
        note text,
        pk integer primary key
      );`,
    ),
  ).toEqual({
    t: { id: true, n: true, m: true, g: true, created: true, flag: true, title: false, note: true, pk: false },
  })
})

test("mysql: Insert makes AUTO_INCREMENT, serial, DEFAULT, GENERATED and nullable columns optional", () => {
  expect(
    optional(
      "mysql",
      `create table t (
        id bigint unsigned not null auto_increment primary key,
        s serial,
        qty int not null default 1,
        g int as (qty * 2) virtual,
        h int not null generated always as (qty) stored,
        title varchar(20) not null,
        note text,
        at datetime not null default current_timestamp on update current_timestamp
      );
      alter table t add column extra int not null default 7;
      alter table t add column req int not null;`,
    ),
  ).toEqual({
    t: { id: true, s: true, qty: true, g: true, h: true, title: false, note: true, at: true, extra: true, req: false },
  })
})
