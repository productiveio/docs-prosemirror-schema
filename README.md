# @productiveio/docs-prosemirror-schema

The wire model of the Productive Docs ProseMirror schema, and a validator for Docs bodies. Every app that reads or writes a Docs body (frontend, fantastic-productive, docs-realtime, ai-agent) builds its schema from this package, so a node or attribute exists everywhere or nowhere.

Only the Docs schema lives here. The rich-text schema of task descriptions and comments, and the chat schemas, stay in the apps.

## What is in the package

- **The model:** every node and mark with its content expression, group, marks, attributes and defaults, in wire order. Nothing about HTML.
- **`createSchema(view)`:** builds a `Schema` from the model plus the app's own view layer. The view layer may set only `parseDOM`, `toDOM` and editor behaviour (`selectable`, `draggable`, `defining`, `isolating`, …), and only on types the model has, so an app cannot change what goes over the wire.
- **`validateDoc(body, {strict})`:** checks a body as JSON or a string, and returns every error with its JSON path. Strict mode (the default) also rejects attributes the model does not declare; lenient mode ignores them, the way `nodeFromJSON` drops them.
- **`dist/validator.iife.js`:** the validator bundled with `prosemirror-model` for an embedded JS runtime. It sets `globalThis.validateDoc(body, strict)`.

```ts
import {createSchema, validateDoc} from '@productiveio/docs-prosemirror-schema';

export const docSchema = createSchema({
  nodes: {paragraph: {parseDOM: [{tag: 'p'}], toDOM: () => ['p', 0]}},
});

const {valid, errors} = validateDoc(body, {strict: false});
```

`prosemirror-model` is a peer dependency: the app's own copy is used, so `instanceof` checks keep working.

## Changing the model

A change here changes what every app reads and writes. Add attributes with a default and keep changes additive; a removal or rename needs a data migration of existing bodies. docs-realtime adopts a new version before the clients, because a server on an older model drops attributes it does not know.

## Development

```sh
npm ci
npm run typecheck
npm test
npm run build
```

## Releasing

Bump `version` in `package.json`, merge, then push a tag `v<version>`. The Publish workflow checks that the tag matches the version and publishes to npm through trusted publishing, so the repo holds no npm token.
