import type { DiagnosticRow } from "hamur/kit"

export const DIAGNOSTICS = {
  HAMUR_E5901: {
    title: "An icon option has an invalid value",
    message: "{text}",
    cause: "An `icon` option has a value the module does not accept. The message names the option.",
    fix: "Fix the option as the message says.",
  },
  HAMUR_E5902: {
    title: "An icon:collections entry is not Iconify JSON",
    message: "icon:collections: collections[{prefix}] must be Iconify JSON, {{ prefix, icons }}",
    cause: "An entry of the `icon:collections` hook is not Iconify JSON.",
    fix: "Pass `{ prefix, icons }`.",
  },
  HAMUR_E5903: {
    title: "appConfig.icon.customize is a function",
    message:
      "appConfig.icon.customize is a function, and the app config is sent to the browser as data; pass customize as a prop of Icon",
    cause: "`appConfig.icon.customize` is a function. The app config is sent to the browser as data.",
    fix: "Pass `customize` as a prop of `Icon`.",
    retired: true,
  },
  HAMUR_E5904: {
    title: "The client icon bundle is over its size limit",
    message: "{text}",
    cause: "The icons bundled into the client are over the size limit.",
    fix: "Bundle fewer icons, or raise the limit. The message says by how much.",
  },
  HAMUR_E5905: {
    title: "A custom icon file is not an SVG",
    message: "not an SVG file (no <svg> element)",
    cause: "A custom icon file has no `<svg>` element.",
    fix: "Use an SVG file.",
  },
  HAMUR_E5906: {
    title: "A custom icon name is not a valid name",
    message: "custom icon name {name} must match {pattern}",
    cause: "A custom icon name does not match the allowed pattern.",
    fix: "Rename the file.",
  },
  HAMUR_E5907: {
    title: "Two custom icons have one name",
    message: "icon name {name} is also the name of {origin}",
    cause: "Two custom icon files give one icon name.",
    fix: "Rename one.",
  },
  HAMUR_E5908: {
    title: "loadIconCollections names a bad prefix",
    message: 'loadIconCollections: "{prefix}" is not a collection prefix',
    cause: "A prefix given to `loadIconCollections` is not the name of an Iconify collection.",
    fix: "Pass collection prefixes such as `mdi`.",
  },
  HAMUR_E5909: {
    title: "loadIconCollections finds no collection",
    message:
      'loadIconCollections: collection "{prefix}" is not installed; looked for {looked} from {rootDir} up. Add @iconify-json/{prefix} to the app\'s devDependencies',
    cause: "A test loads an icon collection that is not installed in `node_modules`.",
    fix: "Install `@iconify-json/<prefix>` as a dev dependency.",
  },
} as const satisfies Record<string, DiagnosticRow>
