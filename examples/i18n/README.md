# i18n

A Hamur app on html (`@hamur/adapter-html`) with `@hamur/i18n`: three locales (`en`, `fr`, `de`) under the `prefix_except_default` strategy, messages in `locales/<code>.json`, a language switcher in the layout, and a page that reads its messages with `useI18n()` of `@hamur/i18n/html`. The guide is [Internationalization](https://github.com/productdevbook/hamur/blob/main/apps/web/content/12.5-i18n.md).

[Open it in the playground](https://play.hamur.dev/github/productdevbook/hamur/tree/main/examples/i18n).

| URL                              | What                                               |
| -------------------------------- | -------------------------------------------------- |
| `/`                              | the page in English, `<html lang="en">`            |
| `/fr/`, `/de/`                   | the same page in French and German                 |
| any other prefix, such as `/es/` | `404`: a locale that is not configured has no page |

A page's locale comes from its URL only. `t` of the html adapter escapes every message, so a `<` in a message reaches the HTML as `&lt;`. A message key never contains `.`: nested objects in the JSON files give `home.title`.

## Run it

Install once at the repository root with `bun install`, then in this folder:

```sh
bun run dev      # dev server with hot reload on http://localhost:3000
bun run build    # production build into .output/
bun run preview  # serves .output/ on http://localhost:3000
```
