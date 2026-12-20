import type { DiagnosticRow } from "hamur/kit"

export const DIAGNOSTICS = {
  HAMUR_E5501: {
    title: "hamur db runs in an app without db() in use",
    message: "hamur db needs @hamur/db: bun add @hamur/db, then add db() to use",
    cause: "`hamur db` is run, and `@hamur/db` is not in the app's `use`.",
    fix: "Install `@hamur/db` and add `db()` to `use`.",
  },
  HAMUR_E5502: {
    title: "hamur db names a connection the config does not set",
    message: 'No database "{name}": set db.connections.{name} in hamur.config.ts',
    cause: "A `hamur db` command names a connection that is not in `db.connections`.",
    fix: "Set `db.connections.<name>` in `hamur.config.ts`, or use a name that is.",
  },
  HAMUR_E5503: {
    title: "hamur db new has no migration name",
    message: "hamur db new needs a migration name (hamur db new add_users)",
    cause: "`hamur db new` is run without a name.",
    fix: "Pass a name, for example `hamur db new add_users`.",
  },
  HAMUR_E5504: {
    title: "A migration name holds characters other than a-z, 0-9 and _",
    message: "Migration name {name} may hold only a-z, 0-9 and _",
    cause: "A migration name has a character other than `a-z`, `0-9` and `_`.",
    fix: "Use only those.",
  },
  HAMUR_E5505: {
    title: "A db option has an invalid value",
    message: "{subject} must be {expected} (got {shown})",
    cause: "A `db` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E5506: {
    title: "A migration file is not named <number>_<name>.sql",
    message: "{shown}: a migration is named <number>_<name>.sql (0001_init.sql)",
    cause: "A file in a migration folder is not named `<number>_<name>.sql`.",
    fix: "Rename it, for example `0001_init.sql`.",
  },
  HAMUR_E5507: {
    title: "A migration is in two migration directories",
    message: "Migration {file} is in both {first} and {second}",
    cause: "One migration file name is in two migration folders.",
    fix: "Keep it in one.",
  },
  HAMUR_E5508: {
    title: "Two migrations share a number",
    message: "Migrations {a} and {b} share the number {number}",
    cause: "Two migrations have the same number.",
    fix: "Give one a new number.",
  },
  HAMUR_E5509: {
    title: "A db connection binding is already a binding of the wrangler config",
    message:
      "db.connections.{name}.binding {binding} is already the {taken} binding of the app's wrangler config; set db.connections.{name}.binding to another name",
    cause: "A `db.connections.<name>.binding` is the name of a binding the wrangler config already has.",
    fix: "Set it to another name.",
  },
  HAMUR_E5510: {
    title: "A d1 connection is set with db.migrate build or start",
    message:
      "db.connections.{d1} uses d1, whose migrations wrangler applies; build writes them to .output/migrations/{d1}",
    cause:
      'A connection uses `d1`, whose migrations are applied by wrangler, and `db.migrate` is `"build"` or `"start"`.',
    fix: "Apply the migrations from `.output/migrations/<name>` with wrangler, as the message says.",
  },
  HAMUR_E5511: {
    title: "db.migrate start is set on a preset without a server start",
    message:
      'db.migrate "start" needs a server start, which the "{preset}" preset has not; use "build" or run hamur db migrate --prod in the deploy step',
    cause: '`db.migrate: "start"` is set and the preset has no server start.',
    fix: 'Use `"build"`, or run `hamur db migrate --prod` in the deploy step.',
  },
  HAMUR_E5512: {
    title: "The wrangler config cannot be parsed",
    message: "@hamur/db cannot parse {name}: {error}",
    cause:
      "`@hamur/db` reads the D1 bindings from `wrangler.json` or `wrangler.jsonc`, and the file has a syntax error.",
    fix: "Fix the file.",
  },
  HAMUR_E5513: {
    title: "The wrangler config is not a JSON object",
    message: "{name} must contain a JSON object",
    cause:
      "`@hamur/db` reads the D1 bindings from the top level of the wrangler file, and its top level is an array, a string or another value.",
    fix: "Make the file one object.",
  },
  HAMUR_E5514: {
    title: "cloudflare.env is not an environment of wrangler.json",
    message: "@hamur/db: cloudflare.env {env} is not in wrangler.json (envs: {envs})",
    cause: "`cloudflare.env` names an environment that the wrangler config does not have.",
    fix: "Fix the name, or add the environment.",
  },
  HAMUR_E5515: {
    title: "A db connection names a client file that cannot be found",
    message: "Cannot find database client {client} for {at}",
    cause: "A `client` of a db connection does not name a file that exists.",
    fix: "Fix the path.",
  },
  HAMUR_E5516: {
    title: "A db storage mount names a connection that db.connections does not have",
    message:
      'Storage mount "{mount}" uses the db driver with connection {connection}, which db.connections does not have',
    cause: "A storage mount uses the `db` driver with a connection that `db.connections` does not have.",
    fix: "Fix the `connection` of the mount, or add the connection.",
  },
  HAMUR_E5517: {
    title: "A db connection does not fit the preset",
    message:
      'Database "{name}" uses the "{connector}" connector, which the "{preset}" preset cannot run (it runs on: {presets})',
    cause:
      "A connection uses a connector the preset cannot run, or a D1 binding that the wrangler config does not declare. Each line is one problem.",
    fix: "Use another connector or preset, or add a `d1_databases` entry with the binding.",
  },
  HAMUR_E5518: {
    title: "A database client cannot be built",
    message: "Cannot build database client {relative}:\n{result}",
    cause: "A database client file cannot be built. The message holds the bundler's errors.",
    fix: "Fix the errors.",
  },
  HAMUR_W5519: {
    title: "A schema statement is not read for the Row types",
    message: 'db "{name}": {warning}',
    cause: "A statement of the migrations is not read for the `Row` types, so its tables may be typed wrongly.",
    fix: "Use statements the reader knows, or write the type by hand.",
  },
  HAMUR_W5520: {
    title: "A db connection URL holds a password",
    message: 'db.connections.{name}.url holds a password; read it from the env with env("NAME")',
    cause: "A `db.connections.<name>.url` holds a password.",
    fix: 'Declare the variable in `app/env.ts` and write `env("NAME")`.',
  },
  HAMUR_E5521: {
    title: "The db queue names a connection that db.connections does not have",
    message:
      "tasks.queue.connection {connection} is not in db.connections; set db.connections.{name} in hamur.config.ts",
    cause:
      '`tasks.queue: { driver: "db" }` names a `connection` (default `"default"`) that `db.connections` does not have.',
    fix: "Fix `tasks.queue.connection`, or add the connection to `db.connections`.",
  },
  HAMUR_E5522: {
    title: "The db queue is set without @hamur/db",
    message: 'tasks.queue.driver "db" is set, and db() is not in use',
    cause: '`tasks.queue: { driver: "db" }` keeps its rows through `@hamur/db`, which is not in the app\'s `use`.',
    fix: "Add `db()` to `use`.",
  },
  HAMUR_E5523: {
    title: "hamur task retry names no failed run",
    message: "No failed task run {id} in {table}",
    cause: "`hamur task retry` got an id that no failed row of the queue table has.",
    fix: "Pass an id that `hamur task failed` prints.",
  },
  HAMUR_E5524: {
    title: "hamur task retry names a run that still holds its lock",
    message: "Task run {id} is still locked by a run until {until}; retry it after that",
    cause:
      "`hamur task retry` got a failed row whose lock a worker still holds, so a run of it may still write the row.",
    fix: "Run `hamur task retry` again after the time the message gives.",
  },
  HAMUR_E5525: {
    title: "A db factory file does not fit the migrations",
    message: "The db factories do not fit the migrations:\n{problems}",
    cause:
      "A file of `server/db/factories` is named for a table that the connection's migrations do not create, sits in a folder that is not a connection, or has the same name as another file of its folder. Each line is one problem.",
    fix: "Rename the file to the table, move it to the folder of its connection, or add the migration that creates the table.",
  },
  HAMUR_E5526: {
    title: "A db function got an invalid argument",
    message: "{subject} must be {expected}",
    cause:
      "A call on `@hamur/db` (`cursorQuery`, `offsetQuery`, `batch`, `fake`, `factory`, `defineFactory` and the others) got a value it does not accept. The message names the call, the argument and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E5527: {
    title: "A db connector needs an option that is not set",
    message: "{subject} needs {requirement}",
    cause: "A connector needs a `path`, a `binding` or a client file, and `db.connections.<name>` gives none.",
    fix: "Set the option the message names under the connection.",
  },
  HAMUR_E5528: {
    title: "A db connection url reads an env variable that is not set",
    message: "{at}.url reads env {variable}, which is not set",
    cause:
      'The `url` of `db.connections.<name>` or of an `openDatabase` connection is `env("NAME")`, and the run has no `NAME`.',
    fix: "Set the variable in the environment.",
  },
  HAMUR_E5529: {
    title: "The app names a database that db.connections does not have",
    message: 'No database "{name}": set db.connections.{name} in hamur.config.ts',
    cause: "A call asks for a database by a name that is not a key of `db.connections`.",
    fix: "Set `db.connections.<name>` in `hamur.config.ts`, or use a name it has.",
  },
  HAMUR_E5530: {
    title: "A database client file does not fit the connector",
    message: "The database client of {at} must export default defineDatabaseClient(() => client)",
    cause:
      "The file of a `client` connection does not default-export `defineDatabaseClient(...)`, its `query()` returns no `rows` array, or it has no `reserve()` where the call needs one.",
    fix: "Fix the client as the message says.",
  },
  HAMUR_E5531: {
    title: "A db connection's dialect and url differ",
    message: "db.connections.{name} is dialect {dialect} but its url is {adapter}:; set db.connections.{name2}.dialect",
    cause: "`db.connections.<name>.dialect` names one dialect and the url's scheme belongs to another.",
    fix: "Set `dialect` to the one the url's scheme means, or fix the url.",
  },
  HAMUR_E5532: {
    title: "A d1 connection is opened under hamur dev",
    message:
      "db.connections.{name} uses d1, which hamur dev reaches only through the app's wrangler; set db.connections.{name2}.dev to a bun-sqlite connection",
    cause: "`hamur dev` reaches D1 only through the app's wrangler, which it does not run.",
    fix: "Set `db.connections.<name>.dev` to a `bun-sqlite` connection.",
  },
  HAMUR_E5533: {
    title: "The D1 binding of a connection is not in env",
    message:
      'The d1 connector found no D1 binding "{binding}" in env (db.connections.{name}.binding; declare it in d1_databases of the wrangler config)',
    cause: "The `d1` connector found no value for its binding in the Worker's `env`.",
    fix: "Declare the binding in `d1_databases` of the wrangler config, and set `db.connections.<name>.binding` to its name.",
  },
  HAMUR_E5534: {
    title: "Migrations of a d1 connection are run by the app",
    message: "db.connections.{name} uses d1; run wrangler d1 migrations apply or list",
    cause: "D1 migrations are applied by wrangler, so the app does not run them.",
    fix: "Run `wrangler d1 migrations apply`.",
  },
  HAMUR_E5535: {
    title: "db.transaction is used on d1",
    message: "transaction is not available on the d1 connector: D1 has no interactive transactions; use batch([...])",
    cause: "D1 has no interactive transactions.",
    fix: "Use `batch([...])`.",
  },
  HAMUR_E5536: {
    title: "A db call is made where its transaction does not allow it",
    message: "db.{method} was called inside db.transaction; use the tx argument",
    cause:
      "A call is made inside `db.transaction` on `db` instead of `tx`, on `tx` after the transaction ended, nested, with an un-awaited query, or after a statement aborted the transaction.",
    fix: "Use the `tx` argument inside the transaction function, and await every query in it.",
  },
  HAMUR_E5537: {
    title: "A database is used after it was closed",
    message: 'Database "{name}" is closed',
    cause: "A call reached a `Database` whose `close()` already ran.",
    fix: "Do not use the database after `close()`.",
  },
  HAMUR_E5538: {
    title: "An applied migration was renamed or a new one is numbered below it",
    message: "Migration {file} was applied as {renamed}; give it its old name back",
    cause:
      "The migrations table holds a file under another name, or a new file is numbered below one that was applied.",
    fix: "Give the file its old name back, or renumber the new file above the applied ones.",
  },
  HAMUR_E5539: {
    title: "A migration failed",
    message: "Migration {file} failed: {error}{tail}",
    cause: "A statement of a migration was refused by the database, and the migration was rolled back.",
    fix: "Fix the statement the message shows, then run the migrations again.",
  },
  HAMUR_E5540: {
    title: "A db table has no factory",
    message: 'No factory for "{table}" in db "{connection}"; write {file}',
    cause: '`factory("<table>")` was called and its file in `server/db/factories` does not exist.',
    fix: "Write the file the message names, `server/db/factories/<table>.ts` or `<connection>/<table>.ts`.",
  },
  HAMUR_E5541: {
    title: "A db factory file does not export defineFactory",
    message: "{file} must export default defineFactory(...)",
    cause: "The factory file has no default export made by `defineFactory(...)`.",
    fix: "Export `defineFactory(...)` as the default.",
  },
  HAMUR_E5542: {
    title:
      "A database client file does not fit the connector (The database client of … has no query(text, params); return { query, reserve?, end? } from defineDatabaseClient)",
    message:
      "The database client of {at} has no query(text, params); return {{ query, reserve?, end? }} from defineDatabaseClient",
    cause:
      "The file of a `client` connection does not default-export `defineDatabaseClient(...)`, its `query()` returns no `rows` array, or it has no `reserve()` where the call needs one.",
    fix: "Fix the client as the message says.",
  },
  HAMUR_E5543: {
    title:
      "A database client file does not fit the connector (The database client of … returned no rows array from query(); return { rows, changes?, lastInsertId? })",
    message:
      "The database client of {at} returned no rows array from query(); return {{ rows, changes?, lastInsertId? }}",
    cause:
      "The file of a `client` connection does not default-export `defineDatabaseClient(...)`, its `query()` returns no `rows` array, or it has no `reserve()` where the call needs one.",
    fix: "Fix the client as the message says.",
  },
  HAMUR_E5544: {
    title: "A database client file does not fit the connector (… a client with reserve(); the client of … has none)",
    message: "{needs} a client with reserve(); the client of {at} has none",
    cause:
      "The file of a `client` connection does not default-export `defineDatabaseClient(...)`, its `query()` returns no `rows` array, or it has no `reserve()` where the call needs one.",
    fix: "Fix the client as the message says.",
  },
  HAMUR_E5545: {
    title: "A db option has an invalid value (wrong value without the value)",
    message: "{subject} must be {expected}",
    cause: "A `db` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E5546: {
    title: "A db option has an invalid value (….dev is not allowed; a dev connection has no dev of its own)",
    message: "{at}.dev is not allowed; a dev connection has no dev of its own",
    cause: "A `db` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E5547: {
    title: "A db option has an invalid value (….path is required for the … connector)",
    message: "{at}.path is required for the {connector} connector",
    cause: "A `db` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E5548: {
    title: "A db option has an invalid value (….dialect is required for the client connector)",
    message: "{at}.dialect is required for the client connector",
    cause: "A `db` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E5549: {
    title: "A db option has an invalid value (db has no …; connections go under db.connections)",
    message: "db has no {key}; connections go under db.connections",
    cause: "A `db` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E5550: {
    title: "A db option has an invalid value (db.connections[…]: a connection name holds A-Z, a-z, 0-9 and _)",
    message: "db.connections[{key}]: a connection name holds A-Z, a-z, 0-9 and _",
    cause: "A `db` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E5551: {
    title: "A db function got an invalid argument (value not accepted)",
    message: "{subject} {value} is not {expected}",
    cause:
      "A call on `@hamur/db` (`cursorQuery`, `offsetQuery`, `batch`, `fake`, `factory`, `defineFactory` and the others) got a value it does not accept. The message names the call, the argument and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E5552: {
    title: "A db function got an invalid argument (missing requirement)",
    message: "{subject} needs {requirement}",
    cause:
      "A call on `@hamur/db` (`cursorQuery`, `offsetQuery`, `batch`, `fake`, `factory`, `defineFactory` and the others) got a value it does not accept. The message names the call, the argument and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E5553: {
    title: "A db function got an invalid argument (outsideTransaction takes a Database of @hamur/db)",
    message: "outsideTransaction takes a Database of @hamur/db",
    cause:
      "A call on `@hamur/db` (`cursorQuery`, `offsetQuery`, `batch`, `fake`, `factory`, `defineFactory` and the others) got a value it does not accept. The message names the call, the argument and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E5554: {
    title: "A db function got an invalid argument (reserveConnection takes a Database of @hamur/db)",
    message: "reserveConnection takes a Database of @hamur/db",
    cause:
      "A call on `@hamur/db` (`cursorQuery`, `offsetQuery`, `batch`, `fake`, `factory`, `defineFactory` and the others) got a value it does not accept. The message names the call, the argument and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E5555: {
    title:
      'A db function got an invalid argument (batch takes queries of this database ("…"), got a value that is not a query)',
    message: 'batch takes queries of this database ("{name}"), got a value that is not a query',
    cause:
      "A call on `@hamur/db` (`cursorQuery`, `offsetQuery`, `batch`, `fake`, `factory`, `defineFactory` and the others) got a value it does not accept. The message names the call, the argument and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E5556: {
    title: 'A db function got an invalid argument (batch takes queries of this database ("…"), got one of "…")',
    message: 'batch takes queries of this database ("{name}"), got one of "{coreName}"',
    cause:
      "A call on `@hamur/db` (`cursorQuery`, `offsetQuery`, `batch`, `fake`, `factory`, `defineFactory` and the others) got a value it does not accept. The message names the call, the argument and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E5557: {
    title: 'A db function got an invalid argument (db.… value … is a SqlFragment made for …; this connection "…" is …)',
    message: 'db.{method} value {index} is a SqlFragment made for {dialect}; this connection "{name}" is {dialect2}',
    cause:
      "A call on `@hamur/db` (`cursorQuery`, `offsetQuery`, `batch`, `fake`, `factory`, `defineFactory` and the others) got a value it does not accept. The message names the call, the argument and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E5558: {
    title: "A db function got an invalid argument (Invalid queue table name …)",
    message: "Invalid queue table name {table}",
    cause:
      "A call on `@hamur/db` (`cursorQuery`, `offsetQuery`, `batch`, `fake`, `factory`, `defineFactory` and the others) got a value it does not accept. The message names the call, the argument and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E5559: {
    title: "A db function got an invalid argument (defineFactory takes a function (n, fake) => row)",
    message: "defineFactory takes a function (n, fake) => row",
    cause:
      "A call on `@hamur/db` (`cursorQuery`, `offsetQuery`, `batch`, `fake`, `factory`, `defineFactory` and the others) got a value it does not accept. The message names the call, the argument and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E5560: {
    title: 'A db function got an invalid argument (factory("…"): "…" is not a column name)',
    message: 'factory("{table}"): "{column}" is not a column name',
    cause:
      "A call on `@hamur/db` (`cursorQuery`, `offsetQuery`, `batch`, `fake`, `factory`, `defineFactory` and the others) got a value it does not accept. The message names the call, the argument and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E5561: {
    title:
      'A db function got an invalid argument (factory("…").create: row … has no id to select it by; give it an id)',
    message: 'factory("{table}").create: row {index} has no id to select it by; give it an id',
    cause:
      "A call on `@hamur/db` (`cursorQuery`, `offsetQuery`, `batch`, `fake`, `factory`, `defineFactory` and the others) got a value it does not accept. The message names the call, the argument and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E5562: {
    title: "A db function got an invalid argument (fake.int takes integers)",
    message: "fake.int takes integers",
    cause:
      "A call on `@hamur/db` (`cursorQuery`, `offsetQuery`, `batch`, `fake`, `factory`, `defineFactory` and the others) got a value it does not accept. The message names the call, the argument and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E5563: {
    title: "A db function got an invalid argument (fake.int min must not exceed max)",
    message: "fake.int min must not exceed max",
    cause:
      "A call on `@hamur/db` (`cursorQuery`, `offsetQuery`, `batch`, `fake`, `factory`, `defineFactory` and the others) got a value it does not accept. The message names the call, the argument and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E5564: {
    title: "A db function got an invalid argument (fake.float takes finite numbers)",
    message: "fake.float takes finite numbers",
    cause:
      "A call on `@hamur/db` (`cursorQuery`, `offsetQuery`, `batch`, `fake`, `factory`, `defineFactory` and the others) got a value it does not accept. The message names the call, the argument and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E5565: {
    title: "A db function got an invalid argument (fake.float min must not exceed max)",
    message: "fake.float min must not exceed max",
    cause:
      "A call on `@hamur/db` (`cursorQuery`, `offsetQuery`, `batch`, `fake`, `factory`, `defineFactory` and the others) got a value it does not accept. The message names the call, the argument and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E5566: {
    title: "A db function got an invalid argument (fake.date from must not be after to)",
    message: "fake.date from must not be after to",
    cause:
      "A call on `@hamur/db` (`cursorQuery`, `offsetQuery`, `batch`, `fake`, `factory`, `defineFactory` and the others) got a value it does not accept. The message names the call, the argument and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E5567: {
    title: "A db function got an invalid argument (wrong value)",
    message: "{subject} must be {expected} (got {shown})",
    cause:
      "A call on `@hamur/db` (`cursorQuery`, `offsetQuery`, `batch`, `fake`, `factory`, `defineFactory` and the others) got a value it does not accept. The message names the call, the argument and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E5568: {
    title:
      'A db function got an invalid argument (cursorQuery: "…" is a Date, which keeps milliseconds only; end orderBy with a unique column and select the timestamp as text, or order by a column that is not a ',
    message:
      'cursorQuery: "{column}" is a Date, which keeps milliseconds only; end orderBy with a unique column and select the timestamp as text, or order by a column that is not a timestamp',
    cause:
      "A call on `@hamur/db` (`cursorQuery`, `offsetQuery`, `batch`, `fake`, `factory`, `defineFactory` and the others) got a value it does not accept. The message names the call, the argument and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E5569: {
    title: 'A db function got an invalid argument (cursorQuery: the value of "…" cannot be put in a cursor)',
    message: 'cursorQuery: the value of "{column}" cannot be put in a cursor',
    cause:
      "A call on `@hamur/db` (`cursorQuery`, `offsetQuery`, `batch`, `fake`, `factory`, `defineFactory` and the others) got a value it does not accept. The message names the call, the argument and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E5570: {
    title: 'A db function got an invalid argument (cursorQuery: the row has no "…"; select every orderBy column)',
    message: 'cursorQuery: the row has no "{name}"; select every orderBy column',
    cause:
      "A call on `@hamur/db` (`cursorQuery`, `offsetQuery`, `batch`, `fake`, `factory`, `defineFactory` and the others) got a value it does not accept. The message names the call, the argument and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E5571: {
    title: "A db function got an invalid argument (db:migrate takes { connection?: string } (got …))",
    message: "db:migrate takes {{ connection?: string }} (got {payload})",
    cause:
      "A call on `@hamur/db` (`cursorQuery`, `offsetQuery`, `batch`, `fake`, `factory`, `defineFactory` and the others) got a value it does not accept. The message names the call, the argument and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E5572: {
    title: "A db function got an invalid argument (Invalid db storage table name …)",
    message: "Invalid db storage table name {table}",
    cause:
      "A call on `@hamur/db` (`cursorQuery`, `offsetQuery`, `batch`, `fake`, `factory`, `defineFactory` and the others) got a value it does not accept. The message names the call, the argument and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E5573: {
    title:
      'A db function got an invalid argument (db storage key … is too long: … bytes with its mount and a trailing "$", the limit is …)',
    message:
      'db storage key {value} is too long: {size} bytes with its mount and a trailing "$", the limit is {MAX_KEY_BYTES}',
    cause:
      "A call on `@hamur/db` (`cursorQuery`, `offsetQuery`, `batch`, `fake`, `factory`, `defineFactory` and the others) got a value it does not accept. The message names the call, the argument and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E5574: {
    title:
      "A db call is made where its transaction does not allow it (tx.… was called after its transaction ended; run it inside the transaction function)",
    message: "tx.{method} was called after its transaction ended; run it inside the transaction function",
    cause:
      "A call is made inside `db.transaction` on `db` instead of `tx`, on `tx` after the transaction ended, nested, with an un-awaited query, or after a statement aborted the transaction.",
    fix: "Use the `tx` argument inside the transaction function, and await every query in it.",
  },
  HAMUR_E5575: {
    title:
      'A db call is made where its transaction does not allow it (Database "…" has one connection, which db.transaction holds; a storage call on it inside the transaction would wait for the transaction. Use ',
    message:
      'Database "{name}" has one connection, which db.transaction holds; a storage call on it inside the transaction would wait for the transaction. Use storage before or after the transaction, or mount it on another connection (storage.<mount>.connection)',
    cause:
      "A call is made inside `db.transaction` on `db` instead of `tx`, on `tx` after the transaction ended, nested, with an un-awaited query, or after a statement aborted the transaction.",
    fix: "Use the `tx` argument inside the transaction function, and await every query in it.",
  },
  HAMUR_E5576: {
    title:
      "A db call is made where its transaction does not allow it (transaction cannot be nested; use the tx argument)",
    message: "transaction cannot be nested; use the tx argument",
    cause:
      "A call is made inside `db.transaction` on `db` instead of `tx`, on `tx` after the transaction ended, nested, with an un-awaited query, or after a statement aborted the transaction.",
    fix: "Use the `tx` argument inside the transaction function, and await every query in it.",
  },
  HAMUR_E5577: {
    title:
      "A db call is made where its transaction does not allow it (transaction returned a query it did not await; await it inside the transaction function)",
    message: "transaction returned a query it did not await; await it inside the transaction function",
    cause:
      "A call is made inside `db.transaction` on `db` instead of `tx`, on `tx` after the transaction ended, nested, with an un-awaited query, or after a statement aborted the transaction.",
    fix: "Use the `tx` argument inside the transaction function, and await every query in it.",
  },
  HAMUR_E5578: {
    title:
      "A db call is made where its transaction does not allow it (transaction was rolled back: a statement in it failed, which aborts a postgres transaction; let the error end the transaction function, or ru",
    message:
      "transaction was rolled back: a statement in it failed, which aborts a postgres transaction; let the error end the transaction function, or run the statement in tx.batch",
    cause:
      "A call is made inside `db.transaction` on `db` instead of `tx`, on `tx` after the transaction ended, nested, with an un-awaited query, or after a statement aborted the transaction.",
    fix: "Use the `tx` argument inside the transaction function, and await every query in it.",
  },
  HAMUR_E5579: {
    title:
      "An applied migration was renamed or a new one is numbered below it (Migration … is numbered below …, which is already applied; renumber it after …)",
    message: "Migration {file} is numbered below {highest}, which is already applied; renumber it after {id}",
    cause:
      "The migrations table holds a file under another name, or a new file is numbered below one that was applied.",
    fix: "Give the file its old name back, or renumber the new file above the applied ones.",
  },
  HAMUR_E5580: {
    title: "A db connection is missing on a preset that keeps no files",
    message: "@hamur/db needs db.connections.default on the {preset} preset: its file system does not keep files",
    cause:
      "The preset's file system does not keep files, so the default sqlite file would be lost, and `db.connections.default` is not set.",
    fix: "Set `db.connections.default` to a connector the preset runs.",
  },
  HAMUR_E5581: {
    title: "A d1 binding is not in the wrangler config",
    message:
      'db.connections.{name} uses the d1 binding "{binding}", which the app\'s wrangler config does not declare; add a d1_databases entry with binding "{binding}"',
    cause: "A d1 connection names a binding that the wrangler config does not declare.",
    fix: "Add a `d1_databases` entry with the binding, or change `binding`.",
  },
  HAMUR_E5582: {
    title: "A module's table needs a db connection that db.connections does not have",
    message: "db.connections has no {connection}",
    cause: "A module keeps rows in a table of a db connection, and `db.connections` does not have that connection.",
    fix: "Add the connection to `db.connections`.",
  },
  HAMUR_E5583: {
    title: "A module's table is not created by the migrations",
    message: "no migration of {connection} creates table {table}",
    cause: "A module keeps rows in a table of the app, and no migration of its connection creates that table.",
    fix: "Add a migration that creates the table with the columns the module's reference lists.",
  },
  HAMUR_E5584: {
    title: "A module's table lacks a column",
    message: "table {table} has no column {column}",
    cause: "A module keeps rows in a table of the app, and the migrations create it without a column the module needs.",
    fix: "Add a migration that gives the table the column, as the module's reference lists it.",
  },
  HAMUR_E5585: {
    title: "The db setup found several problems",
    message: "{count} database problems:\n{lines}",
    cause: "Several db connections, storage mounts or clients are invalid in one build. Each line is one problem.",
    fix: "Fix the problems the lines name.",
  },
  HAMUR_E5586: {
    title: "openDatabase names a connection of db.connections",
    message: 'Database "{name}" is set in db.connections; openDatabase opens a name the config does not use',
    cause:
      "`openDatabase(name, …)` is called with a name that `db.connections` has, the name `useDatabase(name)` returns that connection for.",
    fix: "Give the database opened at run time a name of its own, such as the tenant's id.",
  },
  HAMUR_E5587: {
    title: "openDatabase names an opened database with another connection",
    message: "{at} was called before with another connection; one name opens one connection",
    cause:
      "`openDatabase(name, connection)` is called with a name it opened before and another `connector`, `path`, `url`, `searchPath` or `max`.",
    fix: "Give each connection a name of its own, or pass the name's connection again.",
  },
  HAMUR_E5588: {
    title: "An openDatabase url does not name its database by its scheme",
    message:
      "{at}.url does not start with the scheme of its database; start it with postgres://, mysql://, mariadb:// or sqlite://",
    cause:
      "The `bun-sql` url of `openDatabase` has no scheme that names its database (`:memory:`, say), so Bun.SQL opens another database than the dialect read from the url.",
    fix: "Write the url with the scheme of its database.",
  },
  HAMUR_E5589: {
    title: "A Postgres connection does not have its searchPath",
    message:
      'The connection of "{name}" has the search_path {found}, not {expected}, so nothing was run on it; a pooler in front of Postgres must pass search_path on (PgBouncer: pool_mode = session, and search_path in track_extra_parameters, not in ignore_startup_parameters)',
    cause:
      "The `searchPath` of `openDatabase` is sent when the connection opens, and a pooler dropped it, so each query would read and write the tables of another schema.",
    fix: "Let the pooler pass `search_path` on for each client session, or connect to Postgres without it.",
  },
} as const satisfies Record<string, DiagnosticRow>
