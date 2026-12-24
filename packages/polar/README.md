# @hamur/polar

Payments with [Polar](https://polar.sh) for [Hamur](https://github.com/productdevbook/hamur), a full-stack web framework for Bun. It sells subscriptions and one-time products, and keeps a copy of what each customer has in your own database, so no page waits for Polar. It has no dependency.

## Install

```sh
bun add @hamur/polar @hamur/db @hamur/auth
```

Add `polar()` to `use` in `hamur.config.ts`, with `db()` and `auth()`, and pass its options.

## Docs

[Documentation](https://docs.productdevbook.com/) and the [API reference](https://docs.productdevbook.com/api-reference/polar). MIT license.
