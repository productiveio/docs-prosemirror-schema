import assert from 'node:assert/strict';
import {test} from 'node:test';

import {createSchema, marks, nodes, schema} from '../src/index.ts';

test('the schema keeps the wire order of nodes and marks', () => {
  assert.deepEqual(Object.keys(schema.nodes), Object.keys(nodes));
  assert.deepEqual(Object.keys(schema.marks), Object.keys(marks));
  assert.equal(schema.topNodeType.name, 'doc');
});

test('a view layer adds DOM and editor behaviour without touching the wire', () => {
  const toDOM = () => ['p', 0] as const;
  const viewSchema = createSchema({
    nodes: {paragraph: {toDOM, parseDOM: [{tag: 'p'}]}, mention: {defining: true}},
    marks: {strike: {parseDOM: [{tag: 's'}, {tag: 'del'}]}},
  });

  assert.equal(viewSchema.nodes.paragraph.spec.toDOM, toDOM);
  assert.equal(viewSchema.nodes.paragraph.spec.content, 'inline*');
  assert.equal(viewSchema.nodes.mention.spec.defining, true);
  assert.deepEqual(viewSchema.marks.strike.spec.parseDOM, [{tag: 's'}, {tag: 'del'}]);
  assert.equal(schema.nodes.paragraph.spec.toDOM, undefined);
});

test('a view layer cannot name unknown types or change wire keys', () => {
  assert.throws(() => createSchema({nodes: {nope: {}}} as never), /unknown node "nope"/);
  assert.throws(() => createSchema({nodes: {paragraph: {content: 'text*'}}} as never), /may not set "content" on node "paragraph"/);
  assert.throws(() => createSchema({marks: {link: {attrs: {}}}} as never), /may not set "attrs" on mark "link"/);
});
