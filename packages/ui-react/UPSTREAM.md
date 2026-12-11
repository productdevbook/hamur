# packages/ui-react and upstream: the fork point

`packages/ui-react` forked from mui/base-ui at `bba5f87a6` (Bump typescript-eslint to 8.72.1
(mui/base-ui#6142), 2026-10-30), the merge base of `next-architecture` and `master` ("How the commit was
determined" below). Since decision 74 (2026-11-13, `docs/design/README.md` Decisions) hamur breaks
from Base UI: upstream is not the spec, no sync item is planned, and an upstream fix may still be
taken as an ordinary item judged on its own (`docs/design/log/break-from-upstream.md`, "Goes").
Upstream's tests stay as regression tests, retired only by the decision that breaks them. The rows
below stay as the record of what the mirror copied and from which commit.

## Upstream commits mirrored by packages/ui-react

Format: one row per mirrored directory. `id` is the argument of `bun scripts/upstream-diff.ts <id>`.
`upstream paths` are the directories the mirror copied, comma-separated. `commit` is the full
mui/base-ui `master` hash whose tree the mirror matches. `mirrored in` is the `next-architecture`
commit that added the directory. The script reads only the rows of the table below. An upstream fix
taken as its own item sets its row's `commit` to the upstream commit it ports, in the same commit.

| id                         | upstream paths                                           | commit                                     | mirrored in |
| -------------------------- | -------------------------------------------------------- | ------------------------------------------ | ----------- |
| `switch`                   | `tests/ui-upstream/react/src/switch`                              | `bba5f87a6ada7d15a55c201c203eb797e35d84c9` | `5a1978534` |
| `field`                    | `tests/ui-upstream/react/src/field`                               | `bba5f87a6ada7d15a55c201c203eb797e35d84c9` | `5a1978534` |
| `fieldset`                 | `tests/ui-upstream/react/src/fieldset`                            | `bba5f87a6ada7d15a55c201c203eb797e35d84c9` | `5a1978534` |
| `form`                     | `tests/ui-upstream/react/src/form`                                | `bba5f87a6ada7d15a55c201c203eb797e35d84c9` | `5a1978534` |
| `dialog`                   | `tests/ui-upstream/react/src/dialog`                              | `bba5f87a6ada7d15a55c201c203eb797e35d84c9` | `10011d1f3` |
| `alert-dialog`             | `tests/ui-upstream/react/src/alert-dialog`                        | `bba5f87a6ada7d15a55c201c203eb797e35d84c9` | `1365e4444` |
| `menu`                     | `tests/ui-upstream/react/src/menu`                                | `bba5f87a6ada7d15a55c201c203eb797e35d84c9` | `6c4d79968` |
| `context-menu`             | `tests/ui-upstream/react/src/context-menu`                        | `bba5f87a6ada7d15a55c201c203eb797e35d84c9` | `6c4d79968` |
| `menubar`                  | `tests/ui-upstream/react/src/menubar`                             | `bba5f87a6ada7d15a55c201c203eb797e35d84c9` | `6c4d79968` |
| `popover`                  | `tests/ui-upstream/react/src/popover`                             | `bba5f87a6ada7d15a55c201c203eb797e35d84c9` | `974b39530` |
| `tooltip`                  | `tests/ui-upstream/react/src/tooltip`                             | `bba5f87a6ada7d15a55c201c203eb797e35d84c9` | `10011d1f3` |
| `merge-props`              | `tests/ui-upstream/react/src/merge-props`                         | `bba5f87a6ada7d15a55c201c203eb797e35d84c9` | `5a1978534` |
| `internals`                | `tests/ui-upstream/react/src/internals, tests/ui-upstream/react/src/utils` | `bba5f87a6ada7d15a55c201c203eb797e35d84c9` | `5a1978534` |
| `types`                    | `tests/ui-upstream/react/src/types`                               | `bba5f87a6ada7d15a55c201c203eb797e35d84c9` | `5a1978534` |
| `direction-provider`       | `tests/ui-upstream/react/src/direction-provider`                  | `bba5f87a6ada7d15a55c201c203eb797e35d84c9` | `6c4d79968` |
| `filter-dropdown`          | `tests/ui-upstream/react/src/filter-dropdown`                     | `bba5f87a6ada7d15a55c201c203eb797e35d84c9` | `6c4d79968` |
| `separator`                | `tests/ui-upstream/react/src/separator`                           | `bba5f87a6ada7d15a55c201c203eb797e35d84c9` | `6c4d79968` |
| `button`                   | `tests/ui-upstream/react/src/button`                              | `bba5f87a6ada7d15a55c201c203eb797e35d84c9` | `68ffe2181` |
| `input`                    | `tests/ui-upstream/react/src/input`                               | `bba5f87a6ada7d15a55c201c203eb797e35d84c9` | `c48f66da1` |
| `toggle`                   | `tests/ui-upstream/react/src/toggle`                              | `bba5f87a6ada7d15a55c201c203eb797e35d84c9` | `92f0845ad` |
| `avatar`                   | `tests/ui-upstream/react/src/avatar`                              | `bba5f87a6ada7d15a55c201c203eb797e35d84c9` | `f05c0f68a` |
| `progress`                 | `tests/ui-upstream/react/src/progress`                            | `bba5f87a6ada7d15a55c201c203eb797e35d84c9` | `923dcf229` |
| `meter`                    | `tests/ui-upstream/react/src/meter`                               | `bba5f87a6ada7d15a55c201c203eb797e35d84c9` | `e24ba149d` |
| `collapsible`              | `tests/ui-upstream/react/src/collapsible`                         | `bba5f87a6ada7d15a55c201c203eb797e35d84c9` | `ad977fdff` |
| `number-field`             | `tests/ui-upstream/react/src/number-field`                        | `bba5f87a6ada7d15a55c201c203eb797e35d84c9` | `9626864f3` |
| `slider`                   | `tests/ui-upstream/react/src/slider`                              | `bba5f87a6ada7d15a55c201c203eb797e35d84c9` | `1aa0e5c85` |
| `otp-field`                | `tests/ui-upstream/react/src/otp-field`                           | `bba5f87a6ada7d15a55c201c203eb797e35d84c9` | `36ea8fe32` |
| `toolbar`                  | `tests/ui-upstream/react/src/toolbar`                             | `bba5f87a6ada7d15a55c201c203eb797e35d84c9` | `6c4d79968` |
| `csp-provider`             | `tests/ui-upstream/react/src/csp-provider`                        | `bba5f87a6ada7d15a55c201c203eb797e35d84c9` | `74a535602` |
| `use-render`               | `tests/ui-upstream/react/src/use-render`                          | `bba5f87a6ada7d15a55c201c203eb797e35d84c9` | `f7ba696db` |
| `unstable-use-media-query` | `tests/ui-upstream/react/src/unstable-use-media-query`            | `bba5f87a6ada7d15a55c201c203eb797e35d84c9` | `60cc59846` |
| `checkbox`                 | `tests/ui-upstream/react/src/checkbox`                            | `bba5f87a6ada7d15a55c201c203eb797e35d84c9` | `b5114419b` |
| `checkbox-group`           | `tests/ui-upstream/react/src/checkbox-group`                      | `bba5f87a6ada7d15a55c201c203eb797e35d84c9` | `cd709bb12` |
| `radio`                    | `tests/ui-upstream/react/src/radio`                               | `bba5f87a6ada7d15a55c201c203eb797e35d84c9` | `33119d892` |
| `radio-group`              | `tests/ui-upstream/react/src/radio-group`                         | `bba5f87a6ada7d15a55c201c203eb797e35d84c9` | `451e21cc4` |
| `toggle-group`             | `tests/ui-upstream/react/src/toggle-group`                        | `bba5f87a6ada7d15a55c201c203eb797e35d84c9` | `e28ec60ab` |
| `tabs`                     | `tests/ui-upstream/react/src/tabs`                                | `bba5f87a6ada7d15a55c201c203eb797e35d84c9` | `a88851ae5` |
| `accordion`                | `tests/ui-upstream/react/src/accordion`                           | `bba5f87a6ada7d15a55c201c203eb797e35d84c9` | `47db1c1a0` |
| `scroll-area`              | `tests/ui-upstream/react/src/scroll-area`                         | `bba5f87a6ada7d15a55c201c203eb797e35d84c9` | `37b37975f` |
| `preview-card`             | `tests/ui-upstream/react/src/preview-card`                        | `bba5f87a6ada7d15a55c201c203eb797e35d84c9` | `97522d75f` |
| `drawer`                   | `tests/ui-upstream/react/src/drawer`                              | `bba5f87a6ada7d15a55c201c203eb797e35d84c9` | `dd1f7ccdc` |
| `toast`                    | `tests/ui-upstream/react/src/toast`                               | `bba5f87a6ada7d15a55c201c203eb797e35d84c9` | `31eed881e` |
| `navigation-menu`          | `tests/ui-upstream/react/src/navigation-menu`                     | `bba5f87a6ada7d15a55c201c203eb797e35d84c9` | `15b300885` |
| `select`                   | `tests/ui-upstream/react/src/select`                              | `bba5f87a6ada7d15a55c201c203eb797e35d84c9` | `727ad1a85` |
| `combobox`                 | `tests/ui-upstream/react/src/combobox`                            | `bba5f87a6ada7d15a55c201c203eb797e35d84c9` | `1235b3862` |
| `autocomplete`             | `tests/ui-upstream/react/src/autocomplete`                        | `bba5f87a6ada7d15a55c201c203eb797e35d84c9` | `bb2e6524c` |

The first eleven rows are the ported components. `merge-props`, `internals` and `types` are the
shared code the first mirror commit copied. `direction-provider`, `filter-dropdown`, `separator` and
`toolbar` came in with Menu because Menu, Menubar and the filterable menu import them.
`packages/ui-utils` is not mirrored: react-next depends on it as `@hamur/ui-utils` (workspace), so its
changes reach the mirror without a copy. The script still lists them as dependencies.

## How the commit was determined

`bba5f87a6` (Bump typescript-eslint to 8.72.1 (mui/base-ui#6142), 2026-10-30) is the merge base of
`next-architecture` and `master`. Three checks:

- History: `git log --merges bba5f87a6..next-architecture` is empty, and the first branch commit
  (`5a1978534`, which made `packages/ui-react`) has `bba5f87a6` as its parent. Every later mirror
  commit sits on that linear history. Author and committer dates match, apart from a few seconds on
  amended commits, so the branch was not rebased onto a newer base.
- `tests/ui-upstream/react` was not edited: `git diff bba5f87a6 next-architecture -- tests/ui-upstream/react
  packages/ui-utils` is empty.
- Content: in the commits that copied `dialog`, `tooltip`, `alert-dialog`, `menu`, `context-menu`
  and `menubar`, every copied file is byte-identical to `bba5f87a6`
  (`git diff --diff-filter=AM bba5f87a6:tests/ui-upstream/react/src/<id> <mirrored in>:packages/ui-react/src/<id>`
  is empty). Only upstream tests were left out. For `dialog`, the same diff against
  `06cf9a006~1`, the commit before upstream's last dialog change, is not empty. `popover` differs
  only in the four files its mirror commit moved to `dom`. The rows mirrored in `5a1978534` were
  edited in that same commit, so for them the history check is the evidence.
