# docs-prosemirror-schema

The Docs ProseMirror schema (wire model and HTML) and the Docs body validator, published as `@productiveio/docs-prosemirror-schema`. README.md describes the API, the rules for changing the model and the release flow.

- `src/spec.ts` is the wire model, `src/dom.ts` its one HTML form; `src/schema.ts` joins them. Apps take both and never redefine `parseDOM`/`toDOM`.
- `src/dom.ts` stays pure: no `document`, no `innerHTML`, so the validator bundle runs without a DOM.
- Wire order of nodes and marks is part of the contract: never reorder.
- Changes to the model are additive; every attribute has a default unless it is required on the wire.
- Validator error messages are part of the contract: clients and their tests match them.
- Before a push: `npm run typecheck`, `npm test`, `npm run build`.
