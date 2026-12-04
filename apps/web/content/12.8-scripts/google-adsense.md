# `googleAdsense`

The `googleAdsense` registry script. It loads `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-1234567890123456` for the input of the example. Call `useScriptGoogleAdsense(input, options?)` from `@hamur/scripts/<library>` in a component, or list it under `scripts.registry.googleAdsense` to load it on every page.

| | |
|---|---|
| Config key | `scripts.registry.googleAdsense` |
| Function | `useScriptGoogleAdsense` of `@hamur/scripts/<library>` |
| Input keys | `client` (required) |
| Default trigger | `client` |
| Script | `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-1234567890123456` |
| Hosts | `pagead2.googlesyndication.com`, `googleads.g.doubleclick.net`, `tpc.googlesyndication.com` |
| Bundle | no |
| Collection proxy | no |
| Consent | none |

## Example

@include samples/scripts/registry/google-adsense.ts

It loads after the app mounted and the first idle callback. The file is not bundled: it is served from the vendor's host. The script sends its own requests to the vendor.

Every key is checked when the config loads and again in `useScriptGoogleAdsense`: a wrong value stops the build with a message that starts with `scripts.registry.googleAdsense`. The registry list is on the [registry](/scripts/registry) page, and the shared options are in [Scripts](/scripts).
