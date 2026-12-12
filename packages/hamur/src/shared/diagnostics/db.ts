import type { DiagnosticRow } from "./row.ts"

export const DIAGNOSTICS = {
  HAMUR_E5501: {
    title: "hamur db runs in an app without @hamur/db in modules",
    messages: ["hamur db needs @hamur/db (bun add @hamur/db, then add it to modules)"],
    cause: "`hamur db` is run, and `@hamur/db` is not in the app's `modules`.",
    fix: "Install `@hamur/db` and add it to `modules`.",
  },
  HAMUR_E5502: {
    title: "hamur db names a connection the config does not set",
    messages: [
      'No database "<connection>": set db.connections.<connection> in hamur.config.ts',
      'No database "<target>": set db.connections.<target> in hamur.config.ts',
    ],
    cause: "A `hamur db` command names a connection that is not in `db.connections`.",
    fix: "Set `db.connections.<name>` in `hamur.config.ts`, or use a name that is.",
  },
  HAMUR_E5503: {
    title: "hamur db new has no migration name",
    messages: ["hamur db new needs a migration name (hamur db new add_users)"],
    cause: "`hamur db new` is run without a name.",
    fix: "Pass a name, for example `hamur db new add_users`.",
  },
  HAMUR_E5504: {
    title: "A migration name holds characters other than a-z, 0-9 and _",
    messages: ['Migration name "<name>" may hold only a-z, 0-9 and _'],
    cause: "A migration name has a character other than `a-z`, `0-9` and `_`.",
    fix: "Use only those.",
  },
  HAMUR_E5505: {
    title: "A db option has an invalid value",
    cause: "A `db` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E5506: {
    title: "A migration file is not named <number>_<name>.sql",
    messages: ["<shown>: a migration is named <number>_<name>.sql (0001_init.sql)"],
    cause: "A file in a migration folder is not named `<number>_<name>.sql`.",
    fix: "Rename it, for example `0001_init.sql`.",
  },
  HAMUR_E5507: {
    title: "A migration is in two migration directories",
    messages: ["Migration <file> is in both <shown> and <shown>"],
    cause: "One migration file name is in two migration folders.",
    fix: "Keep it in one.",
  },
  HAMUR_E5508: {
    title: "Two migrations share a number",
    messages: ["Migrations <a> and <b> share the number <a>"],
    cause: "Two migrations have the same number.",
    fix: "Give one a new number.",
  },
  HAMUR_E5509: {
    title: "A db connection binding is already a binding of the wrangler config",
    messages: [
      'db.connections.<name>.binding "<binding>" is already the <taken> binding of the app\'s wrangler config; set db.connections.<name>.binding to another name',
    ],
    cause: "A `db.connections.<name>.binding` is the name of a binding the wrangler config already has.",
    fix: "Set it to another name.",
  },
  HAMUR_E5510: {
    title: "A d1 connection is set with db.migrate build or start",
    messages: [
      "db.connections.<d1> uses d1, whose migrations wrangler applies; build writes them to .output/migrations/<d1>",
    ],
    cause:
      'A connection uses `d1`, whose migrations are applied by wrangler, and `db.migrate` is `"build"` or `"start"`.',
    fix: "Apply the migrations from `.output/migrations/<name>` with wrangler, as the message says.",
  },
  HAMUR_E5511: {
    title: "db.migrate start is set on a preset without a server start",
    messages: [
      'db.migrate "start" needs a server start, which the "<preset>" preset has not; use "build" or run hamur db migrate --prod in the deploy step',
    ],
    cause: '`db.migrate: "start"` is set and the preset has no server start.',
    fix: 'Use `"build"`, or run `hamur db migrate --prod` in the deploy step.',
  },
  HAMUR_E5512: {
    title: "The wrangler config cannot be parsed",
    messages: ["Cannot parse <name>: <error>"],
    cause:
      "`@hamur/db` reads the D1 bindings from `wrangler.json` or `wrangler.jsonc`, and the file has a syntax error.",
    fix: "Fix the file.",
  },
  HAMUR_E5513: {
    title: "The wrangler config is not a JSON object",
    messages: ["<name> must contain a JSON object"],
    cause:
      "`@hamur/db` reads the D1 bindings from the top level of the wrangler file, and its top level is an array, a string or another value.",
    fix: "Make the file one object.",
  },
  HAMUR_E5514: {
    title: "cloudflare.env is not an environment of wrangler.json",
    messages: ['cloudflare.env "<env>" is not in wrangler.json (envs: <Object>)'],
    cause: "`cloudflare.env` names an environment that the wrangler config does not have.",
    fix: "Fix the name, or add the environment.",
  },
  HAMUR_E5515: {
    title: "A db connection names a client file that cannot be found",
    cause: "A `client` of a db connection does not name a file that exists.",
    fix: "Fix the path.",
  },
  HAMUR_E5516: {
    title: "A db storage mount names a connection that db.connections does not have",
    cause: "A storage mount uses the `db` driver with a connection that `db.connections` does not have.",
    fix: "Fix the `connection` of the mount, or add the connection.",
  },
  HAMUR_E5517: {
    title: "A db connection does not fit the preset",
    cause:
      "A connection uses a connector the preset cannot run, or a D1 binding that the wrangler config does not declare. Each line is one problem.",
    fix: "Use another connector or preset, or add a `d1_databases` entry with the binding.",
  },
  HAMUR_E5518: {
    title: "A database client cannot be built",
    messages: ["Cannot build database client <relative>:\n<result>"],
    cause: "A database client file cannot be built. The message holds the bundler's errors.",
    fix: "Fix the errors.",
  },
  HAMUR_W5519: {
    title: "A schema statement is not read for the Row types",
    messages: ['db "<name>": <warning>'],
    cause: "A statement of the migrations is not read for the `Row` types, so its tables may be typed wrongly.",
    fix: "Use statements the reader knows, or write the type by hand.",
  },
  HAMUR_W5520: {
    title: "A db connection URL holds a password",
    messages: ['db.connections.<name>.url holds a password; read it from the env with env("NAME")'],
    cause: "A `db.connections.<name>.url` holds a password.",
    fix: 'Declare the variable in `app/env.ts` and write `env("NAME")`.',
  },
  HAMUR_E5521: {
    title: "The db queue names a connection that db.connections does not have",
    messages: [
      'tasks.queue.connection "<connection>" is not in db.connections; set db.connections.<connection> in hamur.config.ts',
    ],
    cause:
      '`tasks.queue: { driver: "db" }` names a `connection` (default `"default"`) that `db.connections` does not have.',
    fix: "Fix `tasks.queue.connection`, or add the connection to `db.connections`.",
  },
  HAMUR_E5522: {
    title: "The db queue is set without @hamur/db",
    messages: ['tasks.queue.driver "db" needs @hamur/db in modules'],
    cause: '`tasks.queue: { driver: "db" }` keeps its rows through `@hamur/db`, which is not in the app\'s `modules`.',
    fix: "Add `@hamur/db` to `modules`.",
  },
  HAMUR_E5523: {
    title: "hamur task retry names no failed run",
    messages: ['No failed task run "<id>" in <table>'],
    cause: "`hamur task retry` got an id that no failed row of the queue table has.",
    fix: "Pass an id that `hamur task failed` prints.",
  },
  HAMUR_E5524: {
    title: "hamur task retry names a run that still holds its lock",
    messages: ['Task run "<id>" is still locked by a run until <time>; retry it after that'],
    cause:
      "`hamur task retry` got a failed row whose lock a worker still holds, so a run of it may still write the row.",
    fix: "Run `hamur task retry` again after the time the message gives.",
  },
  HAMUR_E5525: {
    title: "A db factory file does not fit the migrations",
    messages: [
      '<file>: db "<connection>" has no table "<table>" (did you mean "<known>"?)',
      '<file>: db "<connection>" has no table "<table>"',
      '<file>: db.connections has no connection "<connection>"',
      '<first> and <second> both write the factory of "<table>"',
    ],
    cause:
      "A file of `server/db/factories` is named for a table that the connection's migrations do not create, sits in a folder that is not a connection, or has the same name as another file of its folder. Each line is one problem.",
    fix: "Rename the file to the table, move it to the folder of its connection, or add the migration that creates the table.",
  },
  HAMUR_E5526: {
    title: "A db function got an invalid argument",
    cause:
      "A call on `@hamur/db` (`cursorQuery`, `offsetQuery`, `batch`, `fake`, `factory`, `defineFactory` and the others) got a value it does not accept. The message names the call, the argument and what it expects.",
    fix: "Pass the value the message asks for.",
  },
  HAMUR_E5527: {
    title: "A db connector needs an option that is not set",
    cause: "A connector needs a `path`, a `binding` or a client file, and `db.connections.<name>` gives none.",
    fix: "Set the option the message names under the connection.",
  },
  HAMUR_E5528: {
    title: "A db connection url reads an env variable that is not set",
    messages: ['db.connections.<name>.url reads env "<NAME>", which is not set'],
    cause: '`db.connections.<name>.url` is `env("NAME")`, and the run has no `NAME`.',
    fix: "Set the variable in the environment.",
  },
  HAMUR_E5529: {
    title: "The app names a database that db.connections does not have",
    messages: ['No database "<name>": set db.connections.<name> in hamur.config.ts'],
    cause: "A call asks for a database by a name that is not a key of `db.connections`.",
    fix: "Set `db.connections.<name>` in `hamur.config.ts`, or use a name it has.",
  },
  HAMUR_E5530: {
    title: "A database client file does not fit the connector",
    cause:
      "The file of a `client` connection does not default-export `defineDatabaseClient(...)`, its `query()` returns no `rows` array, or it has no `reserve()` where the call needs one.",
    fix: "Fix the client as the message says.",
  },
  HAMUR_E5531: {
    title: "A db connection's dialect and url differ",
    cause: "`db.connections.<name>.dialect` names one dialect and the url's scheme belongs to another.",
    fix: "Set `dialect` to the one the url's scheme means, or fix the url.",
  },
  HAMUR_E5532: {
    title: "A d1 connection is opened under hamur dev",
    cause: "`hamur dev` reaches D1 only through the app's wrangler, which it does not run.",
    fix: "Set `db.connections.<name>.dev` to a `bun-sqlite` connection.",
  },
  HAMUR_E5533: {
    title: "The D1 binding of a connection is not in env",
    cause: "The `d1` connector found no value for its binding in the Worker's `env`.",
    fix: "Declare the binding in `d1_databases` of the wrangler config, and set `db.connections.<name>.binding` to its name.",
  },
  HAMUR_E5534: {
    title: "Migrations of a d1 connection are run by the app",
    messages: ["db.connections.<name> uses d1; run wrangler d1 migrations apply or list"],
    cause: "D1 migrations are applied by wrangler, so the app does not run them.",
    fix: "Run `wrangler d1 migrations apply`.",
  },
  HAMUR_E5535: {
    title: "db.transaction is used on d1",
    messages: [
      "transaction is not available on the d1 connector: D1 has no interactive transactions; use batch([...])",
    ],
    cause: "D1 has no interactive transactions.",
    fix: "Use `batch([...])`.",
  },
  HAMUR_E5536: {
    title: "A db call is made where its transaction does not allow it",
    cause:
      "A call is made inside `db.transaction` on `db` instead of `tx`, on `tx` after the transaction ended, nested, with an un-awaited query, or after a statement aborted the transaction.",
    fix: "Use the `tx` argument inside the transaction function, and await every query in it.",
  },
  HAMUR_E5537: {
    title: "A database is used after it was closed",
    messages: ['Database "<name>" is closed'],
    cause: "A call reached a `Database` whose `close()` already ran.",
    fix: "Do not use the database after `close()`.",
  },
  HAMUR_E5538: {
    title: "An applied migration was renamed or a new one is numbered below it",
    cause:
      "The migrations table holds a file under another name, or a new file is numbered below one that was applied.",
    fix: "Give the file its old name back, or renumber the new file above the applied ones.",
  },
  HAMUR_E5539: {
    title: "A migration failed",
    cause: "A statement of a migration was refused by the database, and the migration was rolled back.",
    fix: "Fix the statement the message shows, then run the migrations again.",
  },
  HAMUR_E5540: {
    title: "A db table has no factory",
    cause: '`factory("<table>")` was called and its file in `server/db/factories` does not exist.',
    fix: "Write the file the message names, `server/db/factories/<table>.ts` or `<connection>/<table>.ts`.",
  },
  HAMUR_E5541: {
    title: "A db factory file does not export defineFactory",
    cause: "The factory file has no default export made by `defineFactory(...)`.",
    fix: "Export `defineFactory(...)` as the default.",
  },
} as const satisfies Record<string, DiagnosticRow>
