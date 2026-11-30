# Offline validation — 2026-11-30

Node v22.16.0, command `node --test biblioteca-dev/test-private-pages.mjs`.

Exact source copies verified with `git hash-object` against GitHub branch blobs:
- biblioteca/private-pages.js: 1fd03b4812a4bdade1919d23ad3feea19d2cb933
- biblioteca-dev/test-private-pages.mjs: 3d551aa1bc682d69b92c9a09ede074d6a9ad0a0d

Result: 8 tests passed, 0 failed, 0 skipped, total 139.179895 ms. Covered invalid identifiers, invalid manifests, denied downloads, invalid binary, cancellation during download and manifest, object URL release, mocked decoder rejection and cancellation during decoding.

This is an offline mocked transport test, not a browser or Supabase integration test. No CI, deployment, or paid resources used. Next gate: real isolated Supabase authorization tests (anonymous, authenticated free, unauthorized private, revoked access), browser decoding and mobile reading, and import of the approved pilot PDF. Do not publish before validation.
