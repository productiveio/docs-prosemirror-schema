# docs-prosemirror-schema

The wire model of the Docs ProseMirror schema and the Docs body validator, published as `@productiveio/docs-prosemirror-schema`. README.md describes the API, the rules for changing the model and the release flow.

- `src/spec.ts` is the model only. HTML (`parseDOM`, `toDOM`) belongs to each app's view layer, never here.
- Wire order of nodes and marks is part of the contract: never reorder.
- Changes to the model are additive; every attribute has a default unless it is required on the wire.
- Validator error messages are part of the contract: clients and their tests match them.
- Before a push: `npm run typecheck`, `npm test`, `npm run build`.
