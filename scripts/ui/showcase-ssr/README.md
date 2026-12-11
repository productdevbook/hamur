# Showcase page styles

What `bun scripts/ui/showcase-check.ts` lays over the pages of the built showcase (`apps/ui-showcase`, `/<library>/<Example>`):

- Tailwind's preflight, which the examples' styles are written against and the showcase does not load, then `harness.css`: the stage
  of the docs page's preview (420 px high, the island as `.host` in the middle of it) on the site's dark ground.

The check builds the showcase with `hamur build --preset bun`, serves it with `hamur preview` on a free port and stops it when it
ends. It marks each page's `<hamur-island>` `.host`, the element the interactions find the example in, and keeps the island's
first element as the server rendered it: with `--ssr`, an example whose first element is not the same node after the island
hydrated was rendered again instead of hydrated, and the check fails on it, on a hydration warning, on a console error, and on a
warning the build logged while it prerendered the pages.

`package.json` is the workspace that holds `axe-core`, which `showcase-docs-check.ts` resolves, and `tailwindcss`, whose preflight `showcase-check.ts` loads.
