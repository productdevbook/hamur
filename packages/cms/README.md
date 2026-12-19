# @hamur/cms

The first-party CMS module for [Hamur](https://github.com/productdevbook/hamur), a full-stack web framework for Bun. It has no dependency.

## Install

A new site, with an admin, pages and posts:

```sh
bunx hamur init my-site --template cms --framework html
```

In an app you have:

```sh
bunx hamur module add content db auth blob cms
```

It adds `cms()` to `use` in `hamur.config.ts`, after the modules it needs; pass its options there.

## Docs

[Documentation](https://docs.productdevbook.com/) and the [API reference](https://docs.productdevbook.com/api-reference/cms). MIT license.
