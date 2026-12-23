import { islandElement } from "../shared/app-id.ts"

/** The element around each island's server HTML, `<appId>-island`. */
export const ISLAND_ELEMENT = islandElement()

/** The element around an island's children, rendered on the server and never hydrated. */
export const SLOT_ELEMENT = "hamur-slot"

/** The attribute of an island given children, naming its slot element's `uid`, `s<uid>`; only the server writes it. */
export const SLOT_UID = "slot-uid"

/** The chunk keys of the directive modules, built-in and added by modules, `island-directives/<name>`. */
export const DIRECTIVE_CHUNKS = "island-directives/"

/** The chunk keys of the island entries of the second libraries, `island-libraries/<library>`. */
export const LIBRARY_CHUNKS = "island-libraries/"

/** The chunk key of the islands' app on an island page (`src/runtime/island-app.ts`), which its first island to start loads. */
export const ISLAND_APP_CHUNK = "island-app"

/** The chunk key of what runs the plugins of an island page (`src/runtime/island-plugins.ts`), which the islands' app imports on a page that lists one. */
export const ISLAND_PLUGINS_CHUNK = "island-plugins"

/** The chunk key of what preloads the imports of an island as its directive fires (`src/runtime/waiting-chunks.ts`), on an island page with one that waits. */
export const WAITING_CHUNK = "island-waiting"

/** The chunk key of the script a document with a foreign island loads when its client entry waits for an event (`src/runtime/islands-start.ts`). */
export const ISLANDS_START_CHUNK = "islands-start"

/** The chunk key of the chunk graph module an island page imports for a chunk its chunk table does not name. */
export const CHUNK_GRAPH_CHUNK = "chunk-graph"

/** The chunk key of the code that gives an island page's held taps back (`src/app/replay-taps.ts`). */
export const REPLAY_TAPS_CHUNK = "replay-taps"

/** The built-in directives that have a module, `src/runtime/island-<name>.ts`; `media` and `time` take the text after `<name>:` as their options. */
export const BUILT_IN_DIRECTIVES = ["idle", "visible", "interaction", "media", "time"] as const
