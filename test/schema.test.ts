import assert from 'node:assert/strict';
import {test} from 'node:test';

import {JSDOM} from 'jsdom';
import {DOMParser, DOMSerializer} from 'prosemirror-model';
import type {Node} from 'prosemirror-model';

import {marks, nodes, schema} from '../src/index.ts';
import {marks as modelMarks, nodes as modelNodes} from '../src/spec.ts';

// jsdom, like a browser, writes style declarations back with a closing semicolon.
const {window} = new JSDOM('');
const document = window.document;

function toHTML(doc: Node): string {
  const div = document.createElement('div');
  div.appendChild(DOMSerializer.fromSchema(schema).serializeFragment(doc.content, {document}));
  return div.innerHTML;
}

function fromHTML(html: string): Node {
  const div = document.createElement('div');
  div.innerHTML = html;
  return DOMParser.fromSchema(schema).parse(div);
}

test('the schema keeps the wire order of nodes and marks', () => {
  assert.deepEqual(Object.keys(schema.nodes), Object.keys(modelNodes));
  assert.deepEqual(Object.keys(schema.marks), Object.keys(modelMarks));
  assert.equal(schema.topNodeType.name, 'doc');
});

test('every node with HTML and every mark has both parseDOM and toDOM', () => {
  const withoutHTML = ['doc', 'text'];
  for (const [name, spec] of Object.entries(nodes)) {
    if (withoutHTML.includes(name)) {
      continue;
    }
    assert.ok(spec.parseDOM?.length, `${name} has parseDOM`);
    assert.ok(spec.toDOM, `${name} has toDOM`);
  }
  for (const [name, spec] of Object.entries(marks)) {
    assert.ok(spec.parseDOM?.length, `${name} has parseDOM`);
    assert.ok(spec.toDOM, `${name} has toDOM`);
  }
});

const p = (text: string, attrs = {}) => ({type: 'paragraph', attrs, content: [{type: 'text', text}]});

const everything = {
  type: 'doc',
  content: [
    {type: 'heading', attrs: {level: 2, id: 'h', horizontalAlign: 'center'}, content: [{type: 'text', text: 'Title'}]},
    {
      type: 'paragraph',
      attrs: {id: 'p', horizontalAlign: 'right'},
      content: [
        {type: 'text', text: 'link', marks: [{type: 'link', attrs: {href: 'https://x.io', title: 't'}}]},
        {type: 'text', text: 'em', marks: [{type: 'em'}]},
        {type: 'text', text: 'del', marks: [{type: 'strike'}]},
        {type: 'text', text: 'u', marks: [{type: 'underline'}]},
        {type: 'text', text: 'b', marks: [{type: 'strong'}]},
        {type: 'text', text: 'c', marks: [{type: 'code'}]},
        {type: 'text', text: 'disc', marks: [{type: 'discussion', attrs: {discussionId: '7', resolvedId: ''}}]},
        {type: 'text', text: 'styled', marks: [{type: 'styles', attrs: {fontSize: '14', fontWeight: '700', textAlign: '', color: 'red', backgroundColor: '', whiteSpace: ''}}]},
        {type: 'var', attrs: {var: 'name'}},
        {type: 'mention', attrs: {id: '5', type: 'person', label: 'Ana', avatarUrl: 'https://a.io/a.png', isDone: false, isRootPage: false}, content: [{type: 'text', text: 'Ana'}]},
        {type: 'emoji_image', attrs: {name: 'agent-coffee', src: 'https://files.productive.io/chiefs/avatars/coffee.svg'}},
        {type: 'image', attrs: {src: 'https://i.io/i.png', alt: 'a', title: 't', width: '50px'}},
        {type: 'br'},
        {type: 'text', text: 'after'},
      ],
    },
    {type: 'blockquote', attrs: {id: 'q'}, content: [p('quote')]},
    {type: 'codeblock', attrs: {id: 'cb', language: 'js'}, content: [{type: 'text', text: 'let a = 1;'}]},
    {type: 'file', attrs: {url: 'https://f.io/f.pdf', name: 'f.pdf', type: 'pdf'}, content: [{type: 'text', text: 'f.pdf'}]},
    {type: 'ol', attrs: {id: 'ol', order: 3}, content: [{type: 'li', content: [p('one')]}]},
    {type: 'ul', attrs: {id: 'ul'}, content: [{type: 'li', content: [p('u')]}]},
    {type: 'checklist', attrs: {id: 'cl'}, content: [{type: 'checklist_item', attrs: {checked: 'true'}, content: [p('done')]}]},
    {
      type: 'table',
      attrs: {id: 't'},
      content: [
        {type: 'table_row', content: [
          {type: 'table_header', attrs: {colspan: 2, rowspan: 1, colwidth: [100, 200], background: 'red', horizontalAlign: 'center', verticalAlign: 'top'}, content: [p('h')]},
        ]},
        {type: 'table_row', content: [
          {type: 'table_cell', attrs: {colspan: 1, rowspan: 1, colwidth: null, background: null, horizontalAlign: null, verticalAlign: null}, content: [p('c')]},
          {type: 'table_cell', attrs: {colspan: 1, rowspan: 1, colwidth: null, background: null, horizontalAlign: null, verticalAlign: 'middle'}, content: [p('d')]},
        ]},
      ],
    },
    {type: 'divider'},
    {type: 'banner', attrs: {id: 'bn', type: 'warning'}, content: [p('b')]},
    {type: 'video', attrs: {videoUrl: 'https://v.io/clip.mp4', inlineIFrameString: null}},
    {type: 'video', attrs: {videoUrl: null, inlineIFrameString: '<iframe src="https://www.youtube.com/embed/abcdefgh" frameborder="0" allowfullscreen></iframe>'}},
    {type: 'columns', attrs: {id: 'cols', columnCount: 2, columnWidths: '1fr 2fr'}, content: [
      {type: 'column', content: [p('l')]},
      {type: 'column', content: [p('r')]},
    ]},
    {type: 'table_of_contents', attrs: {id: 'toc'}},
  ],
};

test('every node and mark survives HTML and back unchanged', () => {
  const doc = schema.nodeFromJSON(everything);
  doc.check();
  const back = fromHTML(toHTML(doc));
  assert.deepEqual(back.toJSON(), doc.toJSON());
});

test('the HTML keeps the server and old-app attribute names', () => {
  const html = toHTML(schema.nodeFromJSON(everything));
  for (const expected of [
    '<h2 id="h" style="text-align: center;">',
    '<p id="p" style="text-align: right;">',
    '<a href="https://x.io" title="t" target="_blank">',
    '<del>del</del>',
    '<span discussion-id="7" resolved-id="" discussion-status="1">',
    'data-styles="{&quot;fontSize&quot;:&quot;14&quot;,&quot;fontWeight&quot;:&quot;700&quot;,&quot;color&quot;:&quot;red&quot;}" style="font-size: 14px; font-weight: 700; color: red;"',
    '<span mention-type="person" mention-id="5" mention-label="Ana" mention-avatar-url="https://a.io/a.png">Ana</span>',
    '<pre id="cb" codeblock-language="js"><code>',
    '<ol id="ol" start="3">',
    '<ul id="cl" type="checklist"><li type="checklist_item" checked="true">',
    '<th colspan="2" data-colwidth="100,200" style="background-color: red; text-align: center; vertical-align: top;">',
    '<banner id="bn" type="warning">',
    '<div class="text-editor-video"><video src="https://v.io/clip.mp4" controls=""></video></div>',
    '<div class="text-editor-video"><iframe src="https://www.youtube.com/embed/abcdefgh" frameborder="0" allowfullscreen=""></iframe></div>',
    '<div id="cols" data-columns="" data-column-count="2" class="prosemirror-columns" style="grid-template-columns: 1fr 2fr;">',
    '<div id="toc" data-table-of-contents="">',
  ]) {
    assert.ok(html.includes(expected), `HTML contains ${expected}`);
  }
});

test('cell spans are read the way browsers render them', () => {
  const cell = (html: string) => fromHTML(html).firstChild!.firstChild!.firstChild!.attrs;
  const table = (cells: string, extraRows = 0) => `<table><tbody><tr>${cells}</tr>${'<tr><td><p>x</p></td></tr>'.repeat(extraRows)}</tbody></table>`;

  assert.equal(cell(table('<td colspan="2px"><p>a</p></td>')).colspan, 2);
  assert.equal(cell(table('<td colspan="auto"><p>a</p></td>')).colspan, 1);
  assert.equal(cell(table('<td colspan="5000"><p>a</p></td>')).colspan, 1000);
  assert.equal(cell(table('<td rowspan="0"><p>a</p></td>', 2)).rowspan, 3);
  assert.equal(cell(table('<td rowspan="9"><p>a</p></td>', 1)).rowspan, 2);
  assert.equal(cell(table('<td rowspan="-1"><p>a</p></td>', 1)).rowspan, 1);
});

test('a rowspan in every cell of a long table parses in linear time, and a later parse counts the rows again', async () => {
  const rows = (count: number, span: string) => Array.from({length: count}, () => `<tr><td rowspan="${span}"><p>x</p></td></tr>`).join('');
  const started = performance.now();
  assert.equal(fromHTML(`<table><tbody>${rows(10000, '1')}</tbody></table>`).firstChild?.childCount, 10000);
  assert.ok(performance.now() - started < 2000, `10000 rows took ${Math.round(performance.now() - started)} ms`);

  const div = document.createElement('div');
  div.innerHTML = `<table><tbody>${rows(2, '0')}</tbody></table>`;
  const firstSpan = () => DOMParser.fromSchema(schema).parse(div).firstChild?.firstChild?.firstChild?.attrs.rowspan;
  assert.equal(firstSpan(), 2);
  await Promise.resolve();
  div.querySelector('tbody')?.insertAdjacentHTML('beforeend', '<tr><td><p>y</p></td></tr>');
  assert.equal(firstSpan(), 3);
});

test('a video keeps only http files and YouTube, Vimeo or Loom embeds', () => {
  const video = (inner: string) => fromHTML(`<div class="text-editor-video">${inner}</div>`).firstChild;

  assert.deepEqual({...video('<iframe src="https://youtu.be/abcdefgh"></iframe>')?.attrs}, {
    inlineIFrameString: '<iframe src="https://www.youtube.com/embed/abcdefgh" frameborder="0" allowfullscreen></iframe>',
    videoUrl: null,
  });
  assert.equal(video('<video src="https://v.io/a.mp4"></video>')?.attrs.videoUrl, 'https://v.io/a.mp4');
  assert.notEqual(video('<iframe src="https://evil.io/x" onload="alert(1)"></iframe>')?.type.name, 'video');
  assert.notEqual(video('<video src="javascript:alert(1)"></video>')?.type.name, 'video');

  const stored = schema.nodeFromJSON({type: 'doc', content: [
    {type: 'video', attrs: {inlineIFrameString: '<iframe src="https://evil.io/x" onload="alert(1)"></iframe>'}},
  ]});
  assert.equal(toHTML(stored), '<div class="text-editor-video"></div>');

  const link = schema.nodeFromJSON({type: 'doc', content: [{type: 'video', attrs: {videoUrl: 'https://youtu.be/abcdefgh'}}]});
  assert.equal(toHTML(link), '<div class="text-editor-video"><iframe src="https://www.youtube.com/embed/abcdefgh" frameborder="0" allowfullscreen=""></iframe></div>');
});

test('an image width is read as the CSS width a resize leaves', () => {
  const width = (value: string) => fromHTML(`<p><img src="https://i.io/i.png" width="${value}"></p>`).firstChild?.firstChild?.attrs.width;

  assert.equal(width('300'), '300px');
  assert.equal(width('120.5px'), '120.5px');
  assert.equal(width('50%'), null);
  assert.equal(width('0'), null);
});

test('a stored colour, alignment or width reaches style only as that one value', () => {
  // Read from toDOM itself: jsdom rewrites colours and drops declarations it does not know.
  const attrsOf = (spec: unknown) => (spec as [string, Record<string, unknown>])[1];
  const node = (type: string, attrs: object) => attrsOf(schema.nodes[type]!.spec.toDOM!(schema.nodes[type]!.create({...attrs})));
  const mark = (attrs: object) => attrsOf(schema.marks.styles!.spec.toDOM!(schema.marks.styles!.create({...attrs}), true));

  for (const color of [
    'white', 'transparent', '#f0f8ff', 'rgb(255, 255, 255)', 'rgba(65, 67, 76, 0.6)', 'rgb(0 0 0 / 50%)', 'oklch(0.97 0 0)',
    'color(srgb 0.995294 0.988235 0.982353)', 'var(--color-background-critical)', 'var(--ds-surface, #FFFFFF)',
    'color-mix(in srgb, var(--a) 10%, rgb(1, 2, 3))',
  ]) {
    assert.equal(node('table_cell', {background: color}).style, `background-color: ${color}`);
    assert.equal(mark({color}).style, `color: ${color};`);
  }
  for (const align of ['start', 'justify', '-webkit-left']) {
    assert.equal(node('paragraph', {horizontalAlign: align}).style, `text-align: ${align}`);
  }
  for (const columnWidths of ['50,50', '1.550fr 0.450fr 1.000fr', '107.5px 803.5px', 'repeat(2, 1fr)', 'minmax(0, 1fr) 30%']) {
    assert.equal(node('columns', {columnWidths}).style, `grid-template-columns: ${columnWidths};`);
  }

  for (const tail of ['; position:fixed; inset:0', ';background-image:url(https://evil.io/x)', '/*', '(', ')', ' !important', '}', '"', '\\3b ']) {
    const bad = {background: `red${tail}`, horizontalAlign: `left${tail}`, verticalAlign: `top${tail}`};
    assert.equal(node('table_cell', bad).style, undefined, tail);
    assert.equal(node('table_header', bad).style, undefined, tail);
    assert.equal(node('paragraph', bad).style, undefined, tail);
    assert.equal(node('heading', {level: 1, ...bad}).style, undefined, tail);
    assert.equal(node('columns', {columnWidths: `1fr 1fr${tail}`}).style, undefined, tail);
    assert.deepEqual(
      mark({color: bad.background, backgroundColor: bad.background, fontSize: `14${tail}`, fontWeight: `700${tail}`, textAlign: bad.horizontalAlign, whiteSpace: `pre${tail}`}),
      {'data-styles': '{}', 'style': ''},
      tail,
    );
  }
  assert.equal(node('table_cell', {background: 'red; position:fixed', verticalAlign: 'top'}).style, 'vertical-align: top');
});

test('an emoji keeps an http picture, and an agent emoji always draws its own', () => {
  const emoji = (html: string) => fromHTML(`<p>${html}</p>`).firstChild?.firstChild;

  assert.deepEqual({...emoji('<img data-emoji-name="party" src="https://e.io/p.png">')?.attrs}, {name: 'party', src: 'https://e.io/p.png'});
  assert.deepEqual({...emoji('<img data-emoji-name="agent-coffee" src="/relative.svg">')?.attrs}, {name: 'agent-coffee', src: ''});
  assert.equal(emoji('<img data-emoji-name="party" src="data:image/png;base64,AA">')?.type.name, 'image');

  const doc = schema.nodeFromJSON({type: 'doc', content: [{type: 'paragraph', content: [
    {type: 'emoji_image', attrs: {name: 'agent-coffee', src: ''}},
    {type: 'emoji_image', attrs: {name: 'party', src: ''}},
  ]}]});
  assert.equal(
    toHTML(doc),
    '<p><img class="emoji-image" data-emoji-name="agent-coffee" src="https://files.productive.io/chiefs/avatars/coffee.svg" alt=":agent-coffee:"><span data-emoji-name="party">:party:</span></p>',
  );
});

test('an agent emoji named without its dash or in another case still draws its picture', () => {
  const coffee = 'https://files.productive.io/chiefs/avatars/coffee.svg';
  const doc = schema.nodeFromJSON({type: 'doc', content: [{type: 'paragraph', content: [
    {type: 'emoji_image', attrs: {name: 'agentcoffee', src: ''}},
    {type: 'emoji_image', attrs: {name: 'agentCoffee', src: ''}},
  ]}]});
  assert.equal(
    toHTML(doc),
    `<p><img class="emoji-image" data-emoji-name="agentcoffee" src="${coffee}" alt=":agentcoffee:"><img class="emoji-image" data-emoji-name="agentCoffee" src="${coffee}" alt=":agentCoffee:"></p>`,
  );

  const parsed = fromHTML(`<p><img data-emoji-name="agentcoffee" src="${coffee}"></p>`).firstChild?.firstChild;
  assert.equal(parsed?.type.name, 'emoji_image');
  assert.deepEqual({...parsed?.attrs}, {name: 'agentcoffee', src: coffee});
});

test('the HTML Next wrote before this schema still parses', () => {
  const doc = fromHTML([
    '<ul data-checklist="" data-id="x"><li data-checked="true"><p>done</p></li></ul>',
    '<div data-banner="warning"><p>b</p></div>',
    '<p><s>gone</s><span data-discussion="7" data-resolved="" class="pm-discussion">disc</span>',
    '<span data-mention="person" data-mention-id="5" class="pm-mention">Ana</span></p>',
  ].join(''));

  assert.deepEqual(JSON.parse(JSON.stringify(doc.toJSON().content)), [
    {type: 'checklist', attrs: {id: null}, content: [{type: 'checklist_item', attrs: {checked: 'true'}, content: [
      {type: 'paragraph', attrs: {id: null, horizontalAlign: null}, content: [{type: 'text', text: 'done'}]},
    ]}]},
    {type: 'banner', attrs: {id: null, type: 'warning'}, content: [
      {type: 'paragraph', attrs: {id: null, horizontalAlign: null}, content: [{type: 'text', text: 'b'}]},
    ]},
    {type: 'paragraph', attrs: {id: null, horizontalAlign: null}, content: [
      {type: 'text', marks: [{type: 'strike'}], text: 'gone'},
      {type: 'text', marks: [{type: 'discussion', attrs: {discussionId: '7', resolvedId: ''}}], text: 'disc'},
      {type: 'mention', attrs: {id: '5', type: 'person', label: 'Ana', avatarUrl: null, isDone: false, isRootPage: false}, content: [{type: 'text', text: 'Ana'}]},
    ]},
  ]);
});
