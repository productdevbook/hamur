# `npm`

The `npm` registry script. It loads `https://cdn.jsdelivr.net/npm/lodash@latest/dist/lodash.min.js` for the input of the example. Call `useScriptNpm(input, options?)` from `@hamur/scripts/<library>` in a component, or list it under `scripts.registry.npm` to load it on every page.

| | |
|---|---|
| Config key | `scripts.registry.npm` |
| Function | `useScriptNpm` of `@hamur/scripts/<library>` |
| Input keys | `packageName` (required), `file`, `version`, `registry` |
| Default trigger | `client` |
| Script | `https://cdn.jsdelivr.net/npm/lodash@latest/dist/lodash.min.js` |
| Hosts | `cdn.jsdelivr.net`, `unpkg.com`, `cdnjs.cloudflare.com` |
| Bundle | yes: `scripts.bundle: ["npm"]` |
| Collection proxy | no |
| Consent | none |

## Example

@include samples/scripts/registry/npm.ts

It loads after the app mounted and the first idle callback. List `npm` in `scripts.bundle` and the build serves the file from your origin with a SHA-384 `integrity` (see [Bundling](/scripts#bundle-a-script-into-your-build)). The script sends its own requests to the vendor.

Every key is checked when the config loads and again in `useScriptNpm`: a wrong value stops the build with a message that starts with `scripts.registry.npm`. The registry list is on the [registry](/scripts/registry) page, and the shared options are in [Scripts](/scripts).
