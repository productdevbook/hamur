# todo-db

A to-do list on React (`@hamur/adapter-react`) with SQL through `@hamur/db`: the `bun-sqlite` connector, one migration and a task that seeds the table. One shared list, no sign-in.

[Open it in the playground](https://play.hamur.dev/github/productdevbook/hamur/tree/main/examples/todo-db).

| File                                 | What                                                                                                                                 |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| `hamur.config.ts`                    | the `@hamur/db` module, `migrate: "start"`, the `default` connection on `.data/todos.sqlite`, and `tasks.runOnStart: ["todos:seed"]` |
| `server/db/migrations/0001_init.sql` | the `todos` table; typegen reads it, so `Row<"todos">` has `id`, `title`, `done` and `created_at`                                    |
| `server/tasks/todos/seed.ts`         | the task `todos:seed`: three todos when the table is empty                                                                           |
| `server/todos.ts`                    | the handlers; every query is a tagged `useDatabase().sql`, `first` or `run`, so a title is a bound parameter                         |

| URL                     | What                                                     |
| ----------------------- | -------------------------------------------------------- |
| `/`                     | the list; the page calls `loadTodos` with `useAsyncData` |
| `GET /api/todos`        | `listTodos`                                              |
| `POST /api/todos`       | `addTodo`: `{ "title": "..." }`; 201                     |
| `PATCH /api/todos/:id`  | `toggleTodo`, in a transaction                           |
| `DELETE /api/todos/:id` | `removeTodo`                                             |

## Run it

Install once at the repository root with `bun install`, then in this folder:

```sh
bun run dev      # applies the migration, runs todos:seed, serves http://localhost:3000
bun run build    # production build into .output/
bun run preview  # serves .output/; applies pending migrations before it listens
```

The database file is `.data/todos.sqlite` in the folder the server runs from, which git ignores. `hamur task run todos:seed` runs the task by hand, and `hamur db status` lists the migrations.
