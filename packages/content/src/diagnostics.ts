import type { DiagnosticRow } from "hamur/kit"

export const DIAGNOSTICS = {
  HAMUR_E5301: {
    title: "content.config.ts is missing",
    message: "@hamur/content needs content.config.ts in {rootDir}",
    cause: "`content()` is in `use` and the app has no `content.config.ts`.",
    fix: "Create `content.config.ts` in the root of the app.",
  },
  HAMUR_E5302: {
    title: "content.config.ts has no default export of defineContentConfig",
    message: "content.config.ts must default-export defineContentConfig({{ collections: {{ … }} }})",
    cause: "`content.config.ts` has no default export made by `defineContentConfig`.",
    fix: "Write `export default defineContentConfig({ collections: { … } })`.",
  },
  HAMUR_E5303: {
    title: "A collection name is not a valid name",
    message: 'content.config.ts: collection name "{name}" must match [a-z][A-Za-z0-9]*',
    cause: "A collection name does not start with a lowercase letter or has a character other than letters and digits.",
    fix: "Rename it to match `[a-z][A-Za-z0-9]*`.",
  },
  HAMUR_E5304: {
    title: "A collection sets both source and loader",
    message: 'content.config.ts: collection "{name}" sets source and loader; set one',
    cause:
      "`source` reads files through the built-in loaders and `loader` replaces them, so a collection takes one way of reading its entries.",
    fix: "Set one.",
  },
  HAMUR_E5305: {
    title: "A collection sets neither source nor loader",
    message: 'content.config.ts: collection "{name}" sets neither source nor loader',
    cause: "A collection needs `source` (files to read) or `loader` (a custom loader) to have any entries.",
    fix: "Set one.",
  },
  HAMUR_E5306: {
    title: "A collection loader has the wrong shape",
    message: 'content.config.ts: collection "{name}": loader must be {{ name: string, load(ctx) }}',
    cause: "A collection's `loader` is not `{ name: string, load(ctx) }`.",
    fix: "Write the loader in that shape.",
  },
  HAMUR_E5307: {
    title: "A collection type is neither page nor data",
    message: 'content.config.ts: collection "{name}": type must be "page" or "data" (got {type})',
    cause: 'A collection\'s `type` is neither `"page"` nor `"data"`.',
    fix: "Use one of the two.",
  },
  HAMUR_E5308: {
    title: "A live collection loader has the wrong shape",
    message:
      'content.config.ts: live collection "{name}": loader must be {{ name?: string, loadCollection(filter), loadEntry(filter) }}',
    cause: "A live collection's loader is not `{ name?, loadCollection(filter), loadEntry(filter) }`.",
    fix: "Write the loader in that shape.",
  },
  HAMUR_E5309: {
    title: "A live collection uses fromComponent",
    message:
      'content.config.ts: live collection "{name}": fromComponent is build-time only; pass the component\'s propsSchema itself',
    cause: "A live collection's schema comes from `fromComponent`, which reads at build time only.",
    fix: "Pass the component's `propsSchema` itself.",
  },
  HAMUR_E5310: {
    title: "A live collection schema is not a Standard Schema",
    message: 'content.config.ts: live collection "{name}": schema must be a Standard Schema',
    cause: "A live collection's `schema` is not a Standard Schema.",
    fix: "Use a schema library that implements Standard Schema.",
  },
  HAMUR_E5311: {
    title: "content transformers is not an array",
    message: "content.config.ts: transformers must be an array of defineTransformer({{ … }})",
    cause: "`transformers` in the content config is not an array.",
    fix: "Write an array of `defineTransformer({ … })`.",
  },
  HAMUR_E5312: {
    title: "A transformer name is not a non-empty string",
    message: "{at}: name must be a non-empty string",
    cause: "A transformer's `name` is not a non-empty string.",
    fix: "Give the transformer a name.",
  },
  HAMUR_E5313: {
    title: "Two transformers have one name",
    message: '{at}: name "{name}" is listed twice',
    cause: "Two transformers have the same `name`.",
    fix: "Rename one.",
  },
  HAMUR_E5314: {
    title: "A transformer extensions is not an array of dotted extensions",
    message: '{at} "{name}": extensions must be an array of extensions with a dot, like [".adoc"]',
    cause: "A transformer's `extensions` is not an array of strings that start with a dot.",
    fix: 'Write `extensions: [".adoc"]`.',
  },
  HAMUR_E5315: {
    title: "A transformer hook is not a function",
    message: '{at} "{name}": {key} must be a function',
    cause: "A hook of a transformer (such as `parse` or `transform`) is not a function.",
    fix: "Make it a function.",
  },
  HAMUR_E5316: {
    title: "A transformer claims a built-in content format",
    message: '{at} "{name}": {extension} is a built-in content format',
    cause: "A transformer lists an extension of a built-in content format (`.md`, `.yml`, `.json`, …).",
    fix: "Remove the extension from the transformer.",
  },
  HAMUR_E5317: {
    title: "Two transformers parse one extension",
    message: '{at} "{name}": {extension} is already parsed by transformer "{other}"',
    cause: "Two transformers list the same extension.",
    fix: "Keep it in one.",
  },
  HAMUR_E5318: {
    title: "fromComponent gets an empty path",
    message: "fromComponent: the component path must be a non-empty string",
    cause: "`fromComponent` got an empty or non-string path.",
    fix: "Pass the path of a component file.",
  },
  HAMUR_E5319: {
    title: "fromComponent is read outside content.config.ts",
    message: "fromComponent: {path} is read only through content.config.ts",
    cause: "`fromComponent` runs in a file other than `content.config.ts`.",
    fix: "Call it in `content.config.ts`.",
  },
  HAMUR_E5320: {
    title: "A fromComponent component cannot be imported at build",
    message: "fromComponent: {file} is not importable at build; export propsSchema from {props}.props.ts",
    cause:
      "The component named in `fromComponent` cannot be imported at build time, as it is a component of a library that needs a compiler.",
    fix: "Export `propsSchema` from a `<component>.props.ts` file beside it.",
  },
  HAMUR_E5321: {
    title: "A fromComponent component is not found",
    message: "fromComponent: {path} not found",
    cause: "The path given to `fromComponent` does not exist.",
    fix: "Fix the path.",
  },
  HAMUR_E5322: {
    title: "A fromComponent component exports no propsSchema",
    message: "fromComponent: {path} exports no propsSchema",
    cause: "The component given to `fromComponent` does not export `propsSchema`.",
    fix: "Export `propsSchema`.",
  },
  HAMUR_E5323: {
    title: "content.search is not false or { collections }",
    message: "content.search must be false or {{ collections: string[] }}",
    cause: "`content.search` is not `false` or `{ collections: string[] }`.",
    fix: "Write one of the two.",
  },
  HAMUR_E5324: {
    title: "content.search names a collection that does not exist",
    message: "{at} is not a collection of content.config.ts",
    cause: "`content.search.collections` names a collection that is not in `content.config.ts`.",
    fix: "Fix the name.",
  },
  HAMUR_E5325: {
    title: "content.search names a collection that is not exposed",
    message: "{at} is not exposed to the client (expose: false); the search index is served to the browser",
    cause:
      "`content.search.collections` names a collection with `expose: false`. The search index is served to the browser.",
    fix: "Expose the collection, or remove it from the search.",
  },
  HAMUR_E5326: {
    title: "content.search names a data collection",
    message: "{at} is not a page collection; only pages have sections",
    cause: "`content.search.collections` names a data collection. Only page collections have sections.",
    fix: "Remove it from the search.",
  },
  HAMUR_E5327: {
    title: 'content.raw is not a boolean or "body"',
    message: 'content.raw must be a boolean or "body" (got {value})',
    cause:
      '`content.raw` turns on serving each page entry\'s source at `<path>.md` and takes only `true`, `false` or `"body"`.',
    fix: 'Use `true`, `false` or `"body"`.',
  },
  HAMUR_E5328: {
    title: "content.llms has the wrong shape",
    message: "{at} must be {shape}",
    cause:
      "`content.llms` is not `true`, `false` or an object of the shape the module reads. The message names the key.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E5329: {
    title: "content.llms is set without site.url",
    message: "content.llms needs site.url for absolute page URLs",
    cause: "`content.llms` is on and `site.url` is not set, so the page URLs cannot be absolute.",
    fix: "Set `site.url`.",
  },
  HAMUR_E5330: {
    title: "A content.llms section names a collection that does not exist",
    message: "{at}.collection {collection} is not a collection of content.config.ts",
    cause: "A section of `content.llms` names a collection that is not in `content.config.ts`.",
    fix: "Fix the name.",
  },
  HAMUR_E5331: {
    title: "A content.llms section names a data collection",
    message: "{at}.collection {collection} is not a page collection",
    cause: "A section of `content.llms` names a data collection.",
    fix: "Name a page collection.",
  },
  HAMUR_E5332: {
    title: "content.clientQuery is neither api nor local",
    message: 'content.clientQuery must be "api" or "local" (got {value})',
    cause:
      '`content.clientQuery` chooses how `queryCollection` runs in the browser: `"api"` posts to the server, `"local"` fetches the collection once; nothing else is read.',
    fix: "Use one of the two.",
  },
  HAMUR_E5333: {
    title: "content.clientQuery api is set with a static preset",
    message: 'content.clientQuery "api" needs a server; a static preset uses "local"',
    cause: '`content.clientQuery` is `"api"` and the preset is a static one, which has no server.',
    fix: 'Use `"local"`.',
  },
  HAMUR_E5334: {
    title: "content.prerender is not a boolean",
    message: "content.prerender must be a boolean (got {value})",
    cause:
      "`content.prerender` adds the path of every page entry to the prerendered routes and takes only `true` or `false`.",
    fix: "Use `true` or `false`.",
  },
  HAMUR_E5335: {
    title: "A content.api option has an invalid value",
    message: "content.api{field} must be {shape} (got {shown})",
    cause: "`content.api` is not `{ rest?, graphql? }` of booleans.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E5336: {
    title: "content.api.rest is on with a static preset",
    message: "content.api.rest needs a server; a static preset serves no route",
    cause: "`content.api.rest` is on and the preset is a static one, which has no server route.",
    fix: "Turn it off, or use a server preset.",
  },
  HAMUR_E5337: {
    title: "content.api.graphql is on without server.graphql",
    message: "content.api.graphql needs server.graphql on",
    cause: "`content.api.graphql` is on and `server.graphql` is off.",
    fix: "Turn `server.graphql` on.",
  },
  HAMUR_E5338: {
    title: "content.chunkSize is not a positive integer",
    message: "content.chunkSize must be a positive integer (got {value})",
    cause:
      "`content.chunkSize` is the number of entries per chunk of a collection in the server bundle, so it must be a whole number of 1 or more.",
    fix: "Use a positive integer.",
  },
  HAMUR_E5339: {
    title: "Two generated GraphQL types have one name",
    message: 'content.api.graphql: two generated types are named "{name}"; rename a collection or a field',
    cause: "Two types generated for the GraphQL API of the content have one name.",
    fix: "Rename a collection or a field.",
  },
  HAMUR_E5340: {
    title: "Two collections have one GraphQL Query field",
    message:
      'content.api.graphql: Query.{field} of collection "{name}" is also Query.{field} of collection "{other}"; rename one',
    cause: "Two collections give the same `Query` field in the generated GraphQL schema.",
    fix: "Rename one of the collections.",
  },
  HAMUR_E5341: {
    title: "A generated GraphQL type has the name of a collection's type",
    message:
      'content.api.graphql: the generated type "{shared}" has the name of a collection\'s type; rename the collection',
    cause: "A type the content module generates has the name of a type of one of your collections.",
    fix: "Rename the collection.",
  },
  HAMUR_E5342: {
    title: "A content.csv option has an invalid value",
    message: "content.csv{field} must be {shape} (got {shown})",
    cause:
      "`content.csv` sets how the loaders read `.csv` files; its delimiter must be one character and its header a boolean.",
    fix: "Use `{ delimiter?: string, header?: boolean }` with a one-character delimiter that is not a quote or a line break.",
  },
  HAMUR_E5343: {
    title: "A schema output is not JSON",
    message: "{at}a schema output must be JSON (got {kind})",
    cause: "The output of a collection schema is not JSON.",
    fix: "Make the schema output plain JSON values.",
  },
  HAMUR_E5344: {
    title: "A content entry fails its collection schema",
    message: "The entry fails its collection schema:\n{issues}",
    cause: "A content entry does not pass its collection's schema. The message gives the schema's issues.",
    fix: "Fix the entry, or the schema.",
  },
  HAMUR_E5345: {
    title: "A schema output is not an object",
    message: "{at}a schema output must be an object",
    cause: "The output of a collection schema is not an object.",
    fix: "Make the schema output an object.",
  },
  HAMUR_E5346: {
    title: "A content field name is reserved",
    message: '{shown}: {kind} field "{field}" is reserved',
    cause: "A content entry has a field with a name Hamur reserves for its own.",
    fix: "Rename the field.",
  },
  HAMUR_E5347: {
    title: "A content transformer fails",
    message: '{shown}: transformer "{transformer}" failed: {error}',
    cause: "A content transformer threw. The message names the file and the transformer.",
    fix: "Fix the transformer, or the file it failed on.",
  },
  HAMUR_E5348: {
    title: "A content transformer returns no object",
    message: '{shown}: transformer "{transformer}" must return an object from {hook}',
    cause: "A transformer's `transform` or `parse` returned something that is not an object.",
    fix: "Return an object.",
  },
  HAMUR_E5349: {
    title: "A content:file:afterParse hook fails",
    message: "{shown}: content:file:afterParse failed: {error}",
    cause: "A `content:file:afterParse` hook threw.",
    fix: "Fix the hook, or the file it failed on.",
  },
  HAMUR_E5350: {
    title: "A data entry is not an object",
    message: "{place}: a data entry is an object",
    cause: "A file in a data collection holds a value that is not an object.",
    fix: "Write each entry as an object.",
  },
  HAMUR_E5351: {
    title: "A content:file:beforeParse hook fails",
    message: "{file}: content:file:beforeParse failed: {error}",
    cause: "A `content:file:beforeParse` hook threw.",
    fix: "Fix the hook, or the file it failed on.",
  },
  HAMUR_E5352: {
    title: "A content:file:beforeParse hook leaves a body that is not a string",
    message: "{file}: content:file:beforeParse must leave file.body a string",
    cause: "A `content:file:beforeParse` hook left `file.body` as a value that is not a string.",
    fix: "Leave a string.",
  },
  HAMUR_E5353: {
    title: "A content loader fails",
    message: 'content: loader "{loader}" failed: {error}',
    cause: "A collection loader threw. The message names the loader and the error.",
    fix: "Fix the loader.",
  },
  HAMUR_E5354: {
    title: "Two content files have one path",
    message: "content: {other} and {shown} both have path {path}",
    cause: "Two content files give one `path`.",
    fix: "Rename one, or give one another path.",
  },
  HAMUR_E5355: {
    title: "A content file has a format that is not supported",
    message: "{shown}: .{extension} is not {kind} ({formats})",
    cause: "A content file has an extension that the collection does not read.",
    fix: "Use `md`, `yml`, `yaml`, `json`, `json5`, `toml` or `csv`, or add a transformer.",
  },
  HAMUR_E5356: {
    title: "A page collection file holds several documents",
    message: "{shown}: a page collection entry is one document; move the file to a data collection",
    cause: "A file in a page collection holds more than one document. A page entry is one document.",
    fix: "Move the file to a data collection.",
  },
  HAMUR_E5357: {
    title: "A content file holds the wrong kind of value",
    message: "{shown}: a {kind} file holds an object",
    cause: "A file holds a kind of value that its collection does not take, for example an array in a page file.",
    fix: "Write the value the message names.",
  },
  HAMUR_E5358: {
    title: "A data file is not found",
    message: "{shown}: file not found",
    cause: "A data file named in a collection does not exist.",
    fix: "Fix the path.",
  },
  HAMUR_E5359: {
    title: "A content data file has a syntax error",
    message: "The data file has a syntax error: {cause}",
    cause:
      "A content data file (YAML, JSON, TOML, CSV) has a syntax error; the message is the parser's. In YAML an alias that points at itself and aliases that expand to too much text are errors too.",
    fix: "Fix the file.",
  },
  HAMUR_E5360: {
    title: "A csv row has another field count than its header",
    message: "row has {count} {noun}, the header has {header}",
    cause: "A row of a CSV file has a number of fields other than its header.",
    fix: "Give every row as many fields as the header.",
  },
  HAMUR_E5361: {
    title: "A content source repository is not a GitHub or GitLab URL",
    message: "content: {repository} is not a GitHub or GitLab repository URL",
    cause: "A git source's repository is not a GitHub or GitLab URL.",
    fix: "Use the URL of a repository on one of them.",
  },
  HAMUR_E5362: {
    title: "A repository archive is larger than its limit once unpacked",
    message: "content: cannot read the archive of {shown} (larger than {maxUnpacked} bytes unpacked)",
    cause: "A repository archive is larger than the limit once unpacked.",
    fix: "Use a smaller repository, or a subfolder of it.",
  },
  HAMUR_E5363: {
    title: "A repository archive cannot be read",
    message: "content: cannot read the archive of {shown} ({error})",
    cause: "The archive of a repository could not be read. The message ends with the reason.",
    fix: "Check the repository and the network, then build again.",
  },
  HAMUR_E5364: {
    title: "A repository archive entry leaves the repository",
    message: 'content: {shown}: archive entry "{name}" leaves the repository',
    cause: "An entry of the repository archive has a path that leaves the repository. The archive is refused.",
    fix: "Use another source.",
  },
  HAMUR_E5365: {
    title: "A git source sets both branch and tag",
    message: "content: {shown}: set branch or tag, not both",
    cause: "A branch and a tag each name a commit to download, so a git source with both has two refs to choose from.",
    fix: "Set one.",
  },
  HAMUR_E5366: {
    title: "A repository cannot be fetched and has no cached copy",
    message: "content: cannot fetch {shown} and no cached copy exists ({reason})",
    cause: "A repository cannot be fetched, and there is no cached copy.",
    fix: "Check the network and the repository's access, then build again.",
  },
  HAMUR_E5367: {
    title: "A repository archive cannot be fetched",
    message: "content: cannot fetch {shown} ({status})",
    cause: "The repository archive could not be fetched. The message ends with the reason.",
    fix: "Check the URL, the branch or tag, and the token.",
  },
  HAMUR_E5368: {
    title: "The cached copy of a repository is missing",
    message: "content: the cached copy of {repository} at {cwd} is missing",
    cause: "The cached copy of a repository is missing from its cache folder.",
    fix: "Build again so the repository is fetched.",
  },
  HAMUR_W5369: {
    title: "A collection schema has no JSON Schema for the editor",
    message: "{name}: schema has no JSON Schema{reason}; no editor schema written",
    cause: "A collection's schema gives no JSON Schema, so no editor schema is written for the collection.",
    fix: "Use a schema library that supports `~standard.jsonSchema`, if you want editor support.",
  },
  HAMUR_E5370: {
    title: "A collection matches an .mdx file",
    message:
      'content.config.ts: collection "{collection}" matched {file}; MDX is code, not data: make it a page or import it',
    cause:
      "A collection's `source` matches an `.mdx` file. Collections hold Markdown and data files; MDX is compiled to code.",
    fix: "Move the file under `app/pages/` or import it from a component, or narrow the collection's `include` so it no longer matches.",
  },
  HAMUR_E5371: {
    title: "content.api has a key that is not an option",
    message: "content.api has no key {key}; it takes rest and graphql",
    cause: "`content.api` has a key other than `rest` and `graphql`.",
    fix: "Remove the key, or use `rest` or `graphql`.",
  },
  HAMUR_E5372: {
    title: "A data file holds neither an array nor an object",
    message: "{shown}: expected an array or an object of entries",
    cause:
      "A file of a `file` loader holds a value that is neither an array nor an object, such as a string or a number.",
    fix: "Write the file as an array of entries or an object with one entry for each key.",
  },
  HAMUR_E5373: {
    title: "A repository archive is larger than its limit when downloaded",
    message: "content: cannot fetch {shown} (the archive is larger than {maxBytes} bytes)",
    cause: "The repository archive that the server answered is larger than the download limit.",
    fix: "Use a smaller repository, or a subfolder of it.",
  },
  HAMUR_E5374: {
    title: "useContentPage is called for a data collection",
    message: "useContentPage({collection}): a data collection has no paths",
    cause: "`useContentPage` reads the page of a path, and a data collection has entries without paths.",
    fix: "Call it with a page collection.",
  },
  HAMUR_E5375: {
    title: "ContentRenderer has no value",
    message: "ContentRenderer: value is required",
    cause: "`ContentRenderer` is rendered without a `value` in dev.",
    fix: "Pass the entry, or its body, as `value`.",
  },
  HAMUR_E5376: {
    title: "A search collection is not in content.search.collections",
    message: "{call}({name}): add {name} to {option}",
    cause:
      '`useSearchCollection` or `searchCollection` names a collection that `content.search.collections` does not list, nor, for one with `store: "db"` on a server preset, `cms.search.collections`.',
    fix: 'Add the collection to `content.search.collections`; on a server preset one with `store: "db"` goes in `cms.search.collections`.',
  },
  HAMUR_E5377: {
    title: "renderEntry is called with an entry of a data collection",
    message: 'renderEntry needs a page collection entry (got data collection "{collection}")',
    cause: "`renderEntry` renders a Markdown body, and an entry of a data collection has none.",
    fix: "Pass an entry of a page collection.",
  },
  HAMUR_E5378: {
    title: "A live collection filter is not plain JSON",
    message: "the filter must be plain JSON ({problem})",
    cause: "The filter of a live collection query holds a value that is not JSON, or refers to itself.",
    fix: "Pass strings, finite numbers, booleans, null, arrays and plain objects.",
  },
  HAMUR_E5379: {
    title: "A name is not a live collection",
    message: "{call}: {name} is not a live collection of content.config.ts",
    cause: "A live query names a collection that `content.config.ts` does not define as a live collection.",
    fix: "Use the name of a live collection of `content.config.ts`.",
  },
  HAMUR_E5380: {
    title: "refreshContent collections is not a list of names",
    message: "refreshContent: collections must be an array of collection names",
    cause: "`refreshContent` got `collections` that is not an array of strings.",
    fix: "Pass an array of collection names.",
  },
  HAMUR_E5381: {
    title: "refreshContent names an unknown collection",
    message: "refreshContent: {name} is not a collection of content.config.ts",
    cause: "`refreshContent` names a collection that `content.config.ts` does not define.",
    fix: "Use the name of a collection of `content.config.ts`.",
  },
  HAMUR_E5382: {
    title: "useContentPage runs without @hamur/content",
    message: "useContentPage: add content() to use",
    cause: "`useContentPage` is called and `content()` is not in `use`.",
    fix: "Add `content()` to `use`.",
  },
  HAMUR_E5383: {
    title: "The refresh request body is not valid",
    message: "POST /_hamur/content/refresh: the body must be JSON {{ collections?: string[] }}",
    cause: "A request to the refresh route has a body that is not JSON of that shape.",
    fix: "Send JSON with an optional array of collection names.",
  },
  HAMUR_E5384: {
    title: "A search query is not a string",
    message: "search: the query is a string (got {shown})",
    cause: "`search` got a query that is not a string.",
    fix: "Pass a string.",
  },
  HAMUR_E5385: {
    title: "A search limit is not a non-negative integer",
    message: "search: limit must be a non-negative integer",
    cause: "`search` got a `limit` that is not a non-negative integer.",
    fix: "Pass a non-negative integer.",
  },
  HAMUR_E5386: {
    title: "A fromComponent schema is asked to validate at run time",
    message: "fromComponent: {path} is read only through content.config.ts at build",
    cause:
      "A schema made by `fromComponent` is validated at run time, and it is read only at build through `content.config.ts`.",
    fix: "Use the schema only in `content.config.ts`.",
  },
  HAMUR_E5387: {
    title: "A CSV file has an unterminated quoted field",
    message: "The CSV file has an unterminated quoted field",
    cause: "A quoted field of a CSV content file is not closed before the file ends.",
    fix: "Close the quote.",
  },
  HAMUR_E5388: {
    title: "A CSV file has a character after a closing quote",
    message: "The CSV file has an unexpected character after a closing quote",
    cause: "A quoted field of a CSV content file continues after its closing quote.",
    fix: "Move the character into the quotes, or double the quote.",
  },
  HAMUR_E5389: {
    title: "A CSV file has a quote in an unquoted field",
    message: "The CSV file has an unexpected quote in an unquoted field",
    cause: "A field of a CSV content file that does not start with a quote has one inside.",
    fix: "Quote the field and double the inner quote.",
  },
  HAMUR_E5390: {
    title: "useSearchCollection searches on the server",
    message:
      "useSearchCollection({name}) searches only in the browser; on the server call searchCollection from @hamur/content/server",
    cause:
      "`search()` or `init()` of `useSearchCollection` is called while the server renders. The server bundle of a page holds no search index.",
    fix: "Call them in the browser, from an event or after mount, or search in a handler with `searchCollection` from `@hamur/content/server`.",
  },
  HAMUR_E5391: {
    title: "A collection's store is not db",
    message: 'collection "{name}": store must be "db" (got {shown})',
    cause: '`store` of a collection in `content.config.ts` is set to a value other than `"db"`.',
    fix: 'Set `store: "db"` for a collection whose entries `@hamur/cms` keeps, or remove `store`.',
  },
  HAMUR_E5392: {
    title: "A collection with store db without @hamur/cms",
    message: 'collection "{name}" has store: "db", which @hamur/cms provides; add cms() to use',
    cause:
      'A collection sets `store: "db"`, and `cms()` is not in `use`: its rows are read through the store `@hamur/cms` adds.',
    fix: "Add `cms()` to `use`, or read the collection from files with `source`.",
  },
  HAMUR_E5393: {
    title: "content.clientQuery local with a collection of store db",
    message:
      'content.clientQuery "local" cannot serve collection "{name}", which has store: "db"; its rows are read at run time',
    cause:
      '`content.clientQuery` is `"local"` on a server preset, and an exposed collection sets `store: "db"`. A chunk written at build would never show a publish.',
    fix: 'Use `clientQuery: "api"`, or set `expose: false` on the collection.',
  },
  HAMUR_E5394: {
    title: "content.search lists a collection of store db",
    message:
      'content.search.collections[{index}] "{name}" has store: "db"; @hamur/cms builds its search index at run time',
    cause:
      '`content.search.collections` names a collection with `store: "db"` on a server preset. An index built at build would never show a publish.',
    fix: "Move it to `cms.search.collections`: the task `cms:search` builds its index after each publish.",
  },
  HAMUR_E5395: {
    title: "content.raw with a page collection of store db",
    message:
      'content.raw cannot write the Markdown of collection "{name}", which has store: "db"; its rows are not in the build output',
    cause:
      '`content.raw` is on, on a server preset, and a page collection sets `store: "db"`. A file written at build would never show a publish.',
    fix: 'Turn `content.raw` off; on a server preset the entries of a collection with `store: "db"` have no `<path>.md`.',
    retired: true,
  },
  HAMUR_E5396: {
    title: "content.llms reads a collection of store db",
    message:
      'content.llms section "{title}" reads collection "{name}", which has store: "db"; its rows are not in the build output',
    cause:
      'A section of `content.llms` reads a collection with `store: "db"` on a server preset. A file written at build would never show a publish.',
    fix: 'Remove the section from `content.llms`; on a server preset `/llms.txt` lists no collection with `store: "db"`.',
    retired: true,
  },
  HAMUR_E5397: {
    title: "content.prerender with a page collection of store db",
    message:
      'content.prerender cannot prerender collection "{name}", which has store: "db"; a prerendered file never shows a publish',
    cause: '`content.prerender` is on, on a server preset, and a page collection sets `store: "db"`.',
    fix: "Turn `content.prerender` off, or cache the pages with `swr` or `cache` route rules.",
  },
  HAMUR_E5398: {
    title: "A collection sets both store db and loader",
    message: 'content.config.ts: collection "{name}" sets store: "db" and loader; set one',
    cause:
      'A collection sets `store: "db"` and `loader`. A loader reads the entries at build; the rows of `store: "db"` are read at run time, so one collection cannot take both.',
    fix: 'Keep `store: "db"` for entries kept in `@hamur/cms`, or `loader` for entries read at build; only `source` joins `store`.',
  },
  HAMUR_E5399: {
    title: "The read of a collection cannot be kept",
    message: 'content.config.ts: collection "{name}"{problem}',
    cause:
      'A collection sets a `read` that is not `"everyone"`, `"signedIn"` or `"policy"`, one whose module is not in `use`, or one on a live collection, which takes none.',
    fix: 'Use one of the three values, and add `auth()` to `use` for `"signedIn"` or `cms()` for `"policy"`. Remove `read` from a live collection.',
  },
  HAMUR_E5400: {
    title: "A closed collection would be written for every visitor",
    message: '{what} has read "{read}"{why}',
    cause:
      'A collection whose `read` is not `"everyone"` is built with a static preset or is listed in `content.search.collections`. Both write files that every visitor can fetch.',
    fix: 'Build with a server preset, take the collection out of `content.search.collections`, or set `read: "everyone"`.',
  },
} as const satisfies Record<string, DiagnosticRow>
