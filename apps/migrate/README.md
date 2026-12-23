# migrate.hamur.dev

A reader picks what their app runs on and copies one prompt that makes their coding agent move it to Hamur.

- `data/` is the one source of the facts and the prompts: `frameworks.ts` (the table), `prompt.ts` (what writes a prompt),
  `choices.ts` (the choices in an address), `pages.ts` and `ui-pages.ts` (the rows of each page). `apps/ui` and `apps/web`
  import it too. Its test fails when a guide, a codemod or an adapter is in the repository and not in the table, or the other way.
- Every list is sorted A to Z by its name (`byName`); "Another one" stays last.
- `app/` is the site. The bar, the footer, the search, the caps, the keys and the tokens are `apps/ui`'s, by import.
- `/prompts/<framework>.txt` answers a prompt as plain text and takes the same query as the picker.

```sh
bun run dev
bun run build
bun run typecheck
```
