import assert from 'node:assert/strict';
import {test} from 'node:test';

import {validateDoc} from '../src/index.ts';

const text = (value: string, marks?: unknown[]) => ({type: 'text', text: value, ...(marks ? {marks} : {})});
const paragraph = (...content: unknown[]) => ({type: 'paragraph', content});
const doc = (...content: unknown[]) => ({type: 'doc', content});

test('a valid doc passes as an object and as a JSON string', () => {
  const body = doc(
    {type: 'heading', attrs: {level: 2}, content: [text('Title')]},
    paragraph(text('bold', [{type: 'strong'}]), {type: 'mention', attrs: {id: '1', type: 'person', label: 'Ana'}}),
    {type: 'columns', content: [{type: 'column', content: [paragraph()]}, {type: 'column', content: [paragraph()]}]},
  );

  assert.deepEqual(validateDoc(body), {valid: true, errors: []});
  assert.deepEqual(validateDoc(JSON.stringify(body)), {valid: true, errors: []});
});

test('shape errors carry the JSON path of every offending node', () => {
  const result = validateDoc(
    doc(
      paragraph(text('')),
      {type: 'callout'},
      {type: 'paragraph', attrs: {id: null, color: 'red'}},
      paragraph({type: 'mention', attrs: {type: 'person', label: 'Ana'}}),
      paragraph(text('x', [{type: 'highlight'}, {type: 'link', attrs: {}}])),
    ),
  );

  assert.equal(result.valid, false);
  assert.deepEqual(result.errors, [
    {path: '/content/0/content/0', message: 'Text node must have non-empty text'},
    {path: '/content/1', message: 'Unknown node type "callout"'},
    {path: '/content/2', message: 'Unknown attribute "color" on node "paragraph"'},
    {path: '/content/3/content/0', message: 'Missing required attribute "id" on node "mention"'},
    {path: '/content/4/content/0/marks/0', message: 'Unknown mark type "highlight"'},
    {path: '/content/4/content/0/marks/1', message: 'Missing required attribute "href" on mark "link"'},
  ]);
});

test('content and mark rules are checked by the schema and located', () => {
  assert.deepEqual(validateDoc(doc({type: 'blockquote', content: [{type: 'paragraph', content: [paragraph(text('x'))]}]})).errors, [
    {path: '/content/0/content/0', message: 'Invalid content for node paragraph: <paragraph("x")>'},
  ]);
  assert.deepEqual(validateDoc(doc({type: 'blockquote', content: []})).errors, [
    {path: '/content/0', message: 'Invalid content for node blockquote: <>'},
  ]);
  assert.deepEqual(validateDoc(doc({type: 'columns', content: [{type: 'column', content: [paragraph()]}]})).errors, [
    {path: '/content/0', message: 'Invalid content for node columns: <column(paragraph)>'},
  ]);
  assert.equal(validateDoc(doc({type: 'codeblock', content: [text('x', [{type: 'strong'}])]})).valid, false);
  assert.equal(validateDoc({type: 'doc', content: []}).valid, false);
});

test('the root must be a doc and the input must be JSON', () => {
  assert.deepEqual(validateDoc(paragraph(text('x'))).errors, [{path: '', message: 'Root node must be "doc"'}]);
  assert.equal(validateDoc('{nope').errors[0]?.message.startsWith('Invalid JSON:'), true);
  assert.deepEqual(validateDoc(null).errors, [{path: '', message: 'Node must be an object with a string type'}]);
});

test('lenient mode accepts unknown attributes and still checks everything else', () => {
  const body = doc({type: 'paragraph', attrs: {id: null, textAlign: 'center'}, content: [text('x', [{type: 'link', attrs: {href: 'https://x.io', rel: 'nofollow'}}])]});

  assert.equal(validateDoc(body).valid, false);
  assert.deepEqual(validateDoc(body, {strict: false}), {valid: true, errors: []});
  assert.deepEqual(validateDoc(doc({type: 'callout'}), {strict: false}).errors, [{path: '/content/0', message: 'Unknown node type "callout"'}]);
  assert.deepEqual(validateDoc(doc(paragraph({type: 'mention', attrs: {type: 'person', label: 'Ana'}})), {strict: false}).errors, [
    {path: '/content/0/content/0', message: 'Missing required attribute "id" on node "mention"'},
  ]);
});
