# `vimeoPlayer`

The `vimeoPlayer` registry script. It loads `https://player.vimeo.com/api/player.js` for the input of the example. Call `useScriptVimeoPlayer(input, options?)` from `@hamur/scripts/<library>` in a component, or list it under `scripts.registry.vimeoPlayer` to load it on every page.

| | |
|---|---|
| Config key | `scripts.registry.vimeoPlayer` |
| Function | `useScriptVimeoPlayer` of `@hamur/scripts/<library>` |
| Input keys | none |
| Default trigger | `manual` |
| Script | `https://player.vimeo.com/api/player.js` |
| Hosts | `player.vimeo.com`, `i.vimeocdn.com` |
| Bundle | no |
| Collection proxy | no |
| Consent | none |

## Example

@include samples/scripts/registry/vimeo-player.ts

It loads when `load()` is called or when the trigger you pass fires. The file is not bundled: it is served from the vendor's host. The script sends its own requests to the vendor.

Every key is checked when the config loads and again in `useScriptVimeoPlayer`: a wrong value stops the build with a message that starts with `scripts.registry.vimeoPlayer`. The registry list is on the [registry](/scripts/registry) page, and the shared options are in [Scripts](/scripts).
