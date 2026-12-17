# @productiveio/docs-prosemirror-schema

The Productive Docs ProseMirror schema, its HTML form, and a validator for Docs bodies. Every app that reads or writes a Docs body (frontend, fantastic-productive, docs-realtime, ai-agent) takes its schema from this package, so a node or attribute exists everywhere or nowhere, and a Doc turns into the same HTML and back in every app.

Only the Docs schema lives here. The rich-text schema of task descriptions and comments, and the chat schemas, stay in the apps.

## What is in the package

- **`schema`, `nodes`, `marks`:** every node and mark with its content expression, group, attributes and defaults in wire order, and its one `parseDOM`/`toDOM`. The HTML is the form the server and the old app write (`id`, `type="checklist"`, `mention-*`, `discussion-id`, `<del>`, `<banner>`); parsing also reads the `data-*` form Next wrote before. An app with editor-only needs (node views, test hooks) builds those on top; it does not change the HTML.
- **An image's width is read as a CSS width,** `"<n>px"`; a bare number gets its unit and anything else is dropped.
- **A colour, an alignment or column widths reach `style` only as that one CSS value.** A stored value that would add another declaration is left out of the HTML; the attribute itself is unchanged.
- **Video and emoji are sanitised both ways:** a video keeps only an http(s) file or a YouTube, Vimeo or Loom embed, and is written back without `innerHTML`, a YouTube, Vimeo or Loom link stored as its file written as that embed; an emoji keeps only an http(s) picture, and an agent emoji always draws its own. The helpers (`videoEmbedUrl`, `videoIframeMarkup`, `videoFileUrl`, `emojiImageSrc`, `imageWidth`, `discussionStatus`) are exported for editor views that render the same nodes.
- **`validateDoc(body, {strict})`:** checks a body as JSON or a string, and returns every error with its JSON path. Strict mode (the default) also rejects attributes the model does not declare; lenient mode ignores them, the way `nodeFromJSON` drops them.
- **`dist/validator.iife.js`:** the validator bundled with `prosemirror-model` for an embedded JS runtime. It sets `globalThis.validateDoc(body, strict)`.

```ts
import {schema, validateDoc} from '@productiveio/docs-prosemirror-schema';

const doc = schema.nodeFromJSON(body);
const {valid, errors} = validateDoc(body, {strict: false});
```

`prosemirror-model` is a peer dependency: the app's own copy is used, so `instanceof` checks keep working.

## Changing the model

A change here changes what every app reads and writes. Add attributes with a default and keep changes additive; a removal or rename needs a data migration of existing bodies. docs-realtime adopts a new version before the clients, because a server on an older model drops attributes it does not know.

A change to `parseDOM`/`toDOM` changes the HTML every app copies, pastes and exports. Keep the old form parsing, and cover the new one in the round-trip test.

## Development

```sh
npm ci
npm run typecheck
npm test
npm run build
```

## Releasing

Bump `version` in `package.json`, merge, then push a tag `v<version>`. The Publish workflow checks that the tag matches the version and publishes to npm through trusted publishing, so the repo holds no npm token.
