# Cedar integration corpus

Vendored from https://github.com/cedar-policy/cedar-integration-tests at tag `v4.15.0`, commit
`aff4b8b99acb71aa5b288fa236295cccbb40d541`, the corpus Cedar 4.15.0 (`@cedar-policy/cedar-wasm` 4.15.0, cedar commit
`5f9f92e9af79bb0314ca290a832348c30879cd86`) is tested against. Licensed under the Apache License 2.0: `LICENSE` and
`NOTICE` are the repository's own, unchanged. Copyright Cedar Contributors.

Read by `../oracle.slow.test.ts`. Files are byte for byte as upstream:

- `corpus-tests.tar.gz`: the generated corpus, 5485 cases.
- `tests/{decimal,example_use_cases,ip,multi}/`: the handwritten cases and their policies.
- `sample-data/`: the schemas and entities the handwritten cases read.

Not vendored: `tests/example_use_cases/2a_json_policy.json` and `2a_json_schema.json` with the files only they read, since
they use Cedar's JSON policy and schema formats, which Hamur does not read; the repository's scripts, README and
submodule pointers.
