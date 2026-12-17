import type {DOMOutputSpec, Mark, MarkSpec, Node, NodeSpec} from 'prosemirror-model';

import type {MarkName, NodeName} from './spec.ts';

type NodeDOM = Pick<NodeSpec, 'parseDOM' | 'toDOM'>;
type MarkDOM = Pick<MarkSpec, 'parseDOM' | 'toDOM'>;
type Attrs = Record<string, string | number | null | undefined>;

const TEXT_ALIGN = /text-align:\s*([^;]+)/;
const VERTICAL_ALIGN = /vertical-align:\s*([^;]+)/;
const GRID_COLUMNS = /grid-template-columns:\s*([^;]+)/;
const COLWIDTH = /^\d+(,\d+)*$/;
const HTTP = /^https?:\/\//i;
const MAX_COLSPAN = 1000;
const CSS_TOKEN = /^[\w.%-]+$/;
const CSS_COLOR = /^(#[\da-f]{3,8}|[a-z]+|[a-z-]+\([\w\s#%.,+/()-]*\))$/i;
const CSS_TRACKS = /^[\w\s%.,+()-]+$/;

function declared(element: HTMLElement, pattern: RegExp): string | null {
  const match = pattern.exec(element.getAttribute('style') ?? '');
  return match?.[1] ? match[1].trim() : null;
}

// An attribute comes from JSON anyone with the API can write, so it reaches `style` only as the one value it stands
// for: nothing that ends the declaration, opens a comment or leaves a bracket open.
function cssValue(value: unknown, pattern: RegExp): string | null {
  const text = String(value ?? '').trim();
  if (!pattern.test(text) || text.includes('/*')) {
    return null;
  }
  let open = 0;
  for (const char of text) {
    open += char === '(' ? 1 : char === ')' ? -1 : 0;
    if (open < 0) {
      return null;
    }
  }
  return open === 0 ? text : null;
}

function withAlign(attrs: Attrs, value: unknown): Attrs {
  const align = cssValue(value, CSS_TOKEN);
  return align ? {...attrs, style: `text-align: ${align}`} : attrs;
}

// --- Table cells -------------------------------------------------------------

// Rows left from each row to the end of its section, kept for one synchronous parse: a table is parsed in one go,
// and the next task starts from a fresh map, so rows added or moved later are counted again.
let rowsLeftMemo: WeakMap<Element, number> | null = null;

// Rows from the cell's row to the end of its table section; 1 when the cell sits outside a parsed table.
// Each row is counted once per parse, so a table with a rowspan in every cell parses in linear time.
function rowsLeftInSection(element: HTMLElement): number {
  const first = element.parentElement?.tagName === 'TR' ? element.parentElement : null;
  if (!first) {
    return 1;
  }
  if (!rowsLeftMemo) {
    rowsLeftMemo = new WeakMap();
    void Promise.resolve().then(() => {
      rowsLeftMemo = null;
    });
  }
  const pending: Element[] = [];
  let rowsLeft = 0;
  for (let row: Element | null = first; row; row = row.nextElementSibling) {
    const known = rowsLeftMemo.get(row);
    if (known !== undefined) {
      rowsLeft = known;
      break;
    }
    if (row.tagName === 'TR') {
      pending.push(row);
    }
  }
  for (let i = pending.length - 1; i >= 0; i--) {
    rowsLeft++;
    rowsLeftMemo.set(pending[i]!, rowsLeft);
  }
  return Math.max(rowsLeft, 1);
}

// Spans are read the way browsers render them: "2px" is 2, colspan stops at 1000, and rowspan="0" or a longer
// rowspan stops at the end of the section. NaN, zero and huge spans otherwise break or freeze prosemirror-tables.
function cellSpan(element: HTMLElement, name: 'colspan' | 'rowspan'): number {
  const span = parseInt(element.getAttribute(name) ?? '', 10);
  if (name === 'colspan') {
    return span > 0 ? Math.min(span, MAX_COLSPAN) : 1;
  }
  if (span === 0) {
    return rowsLeftInSection(element);
  }
  return span > 1 ? Math.min(span, rowsLeftInSection(element)) : 1;
}

function cellFromDOM(element: HTMLElement) {
  const widthAttr = element.getAttribute('data-colwidth');
  const widths = widthAttr && COLWIDTH.test(widthAttr) ? widthAttr.split(',').map(Number) : null;
  const colspan = cellSpan(element, 'colspan');
  return {
    colspan,
    rowspan: cellSpan(element, 'rowspan'),
    colwidth: widths && widths.length === colspan ? widths : null,
    background: element.style.backgroundColor || null,
    horizontalAlign: declared(element, TEXT_ALIGN),
    verticalAlign: declared(element, VERTICAL_ALIGN),
  };
}

function cellToDOM(node: Node): Attrs {
  const attrs: Attrs = {};
  if (Number(node.attrs.colspan) !== 1) {
    attrs.colspan = node.attrs.colspan;
  }
  if (Number(node.attrs.rowspan) !== 1) {
    attrs.rowspan = node.attrs.rowspan;
  }
  if (Array.isArray(node.attrs.colwidth)) {
    attrs['data-colwidth'] = node.attrs.colwidth.join(',');
  }
  const background = cssValue(node.attrs.background, CSS_COLOR);
  const horizontalAlign = cssValue(node.attrs.horizontalAlign, CSS_TOKEN);
  const verticalAlign = cssValue(node.attrs.verticalAlign, CSS_TOKEN);
  const styles = [
    background ? `background-color: ${background}` : null,
    horizontalAlign ? `text-align: ${horizontalAlign}` : null,
    verticalAlign ? `vertical-align: ${verticalAlign}` : null,
  ].filter(Boolean);
  if (styles.length > 0) {
    attrs.style = styles.join('; ');
  }
  return attrs;
}

// --- Emoji -------------------------------------------------------------------

const AGENT_EMOJI_BASE = 'https://files.productive.io/chiefs/avatars';
const AGENT_EMOJI_SLUGS = [
  'angry', 'coffee', 'cool', 'finance', 'happy', 'laugh', 'love', 'lunch', 'party',
  'ping', 'researcher', 'sad', 'sick', 'sleeping', 'support', 'thinking', 'vacation', 'worried',
];
/** Colons off, dashes out, lowercased: `agent-cool`, `:agentCool:` and `agentcool` are one agent. */
const agentEmojiKey = (name: string) => name.replace(/^:|:$/g, '').replace(/-/g, '').toLowerCase();
const AGENT_EMOJI_SRC = new Map(AGENT_EMOJI_SLUGS.map((slug) => [agentEmojiKey(`agent-${slug}`), `${AGENT_EMOJI_BASE}/${slug}.svg`]));

/** An emoji's own picture, else the http(s) one it was pasted with, never an agent address its name does not know. */
export function emojiImageSrc(name: string, src: string | null | undefined): string | undefined {
  const agentSrc = AGENT_EMOJI_SRC.get(agentEmojiKey(name));
  if (agentSrc) {
    return agentSrc;
  }
  if (!src || !HTTP.test(src) || src.startsWith(`${AGENT_EMOJI_BASE}/`)) {
    return undefined;
  }
  return src;
}

// --- Image -------------------------------------------------------------------

const IMAGE_WIDTH = /^\d+(\.\d+)?(px)?$/;

/** An image's width as the CSS width a resize leaves, `"<n>px"`; a bare number (an older form) gets its unit, anything else is dropped. */
export function imageWidth(width: unknown): string | null {
  if (typeof width !== 'number' && typeof width !== 'string') {
    return null;
  }
  const text = String(width).trim();
  const px = IMAGE_WIDTH.test(text) ? parseFloat(text) : NaN;
  return px > 0 ? `${px}px` : null;
}

// --- Video -------------------------------------------------------------------

/** The address a video file plays from, or null for anything that is not an http(s) address. */
export function videoFileUrl(value: unknown): string | null {
  const address = typeof value === 'string' ? value.trim() : '';
  return HTTP.test(address) ? address : null;
}

const VIDEO_PROVIDERS: {test: RegExp; embed: (id: string) => string}[] = [
  {test: /^https?:\/\/(?:www\.|m\.)?youtube\.com\/watch\?(?:.*&)?v=([\w-]{6,20})/i, embed: (id) => `https://www.youtube.com/embed/${id}`},
  {test: /^https?:\/\/(?:www\.)?youtube\.com\/embed\/([\w-]+)/i, embed: (id) => `https://www.youtube.com/embed/${id}`},
  {test: /^https?:\/\/youtu\.be\/([\w-]{6,20})/i, embed: (id) => `https://www.youtube.com/embed/${id}`},
  {test: /^https?:\/\/(?:www\.)?vimeo\.com\/(\d{6,12})/i, embed: (id) => `https://player.vimeo.com/video/${id}`},
  {test: /^https?:\/\/player\.vimeo\.com\/video\/(\d+)/i, embed: (id) => `https://player.vimeo.com/video/${id}`},
  {test: /^https?:\/\/(?:www\.)?loom\.com\/share\/([0-9a-f]{16,40})/i, embed: (id) => `https://www.loom.com/embed/${id}`},
  {test: /^https?:\/\/(?:www\.)?loom\.com\/embed\/([\w-]+)/i, embed: (id) => `https://www.loom.com/embed/${id}`},
];

/** The embed address of a YouTube, Vimeo or Loom link, or null for anything else. */
export function videoEmbedUrl(url: string | null | undefined): string | null {
  const address = url?.trim();
  if (!address) {
    return null;
  }
  for (const provider of VIDEO_PROVIDERS) {
    const id = provider.test.exec(address)?.[1];
    if (id) {
      return provider.embed(id);
    }
  }
  return null;
}

/** The inlineIFrameString stored for an embed link, or null when the link is not an allowed provider. */
export function videoIframeMarkup(url: string | null | undefined): string | null {
  const embed = videoEmbedUrl(url);
  return embed ? `<iframe src="${embed}" frameborder="0" allowfullscreen></iframe>` : null;
}

/** The embed address read out of stored iframe markup, without parsing it as HTML. */
export function videoEmbedFromMarkup(markup: unknown): string | null {
  if (typeof markup !== 'string') {
    return null;
  }
  const src = /<iframe\b[^>]*?\ssrc\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(markup);
  return videoEmbedUrl(src?.[1] ?? src?.[2]);
}

// --- Marks helpers -----------------------------------------------------------

const STYLE_CSS: Record<string, (value: string) => string> = {
  fontSize: (value) => `font-size: ${value}px;`,
  fontWeight: (value) => `font-weight: ${value};`,
  textAlign: (value) => `text-align: ${value};`,
  color: (value) => `color: ${value};`,
  backgroundColor: (value) => `background-color: ${value};`,
  whiteSpace: (value) => `white-space: ${value};`,
};

function stylesFromDOM(element: HTMLElement): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(element.getAttribute('data-styles') ?? '{}');
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed as Record<string, unknown> : {};
  } catch {
    return {};
  }
}

function stylesToDOM(attrs: Record<string, unknown>): Attrs {
  const set = Object.keys(STYLE_CSS).filter((key) =>
    attrs[key] && cssValue(attrs[key], key === 'color' || key === 'backgroundColor' ? CSS_COLOR : CSS_TOKEN));
  return {
    'data-styles': JSON.stringify(Object.fromEntries(set.map((key) => [key, attrs[key]]))),
    'style': set.map((key) => STYLE_CSS[key]!(String(attrs[key]))).join(' '),
  };
}

export const DISCUSSION_STATUS = {ACTIVE: '1', RESOLVED: '2'} as const;

/** The discussion-status attribute: "1" active, "2" resolved, "1,2" both, null (not written) for neither. */
export function discussionStatus(discussionId: unknown, resolvedId: unknown): string | null {
  if (discussionId && resolvedId) {
    return `${DISCUSSION_STATUS.ACTIVE},${DISCUSSION_STATUS.RESOLVED}`;
  }
  if (discussionId) {
    return DISCUSSION_STATUS.ACTIVE;
  }
  if (resolvedId) {
    return DISCUSSION_STATUS.RESOLVED;
  }
  return null;
}

// --- Nodes -------------------------------------------------------------------
//
// One HTML form per type, the one the server and the old app already write. Each parseDOM also reads the
// form Next wrote before it took this schema (data-checked, data-mention, data-discussion, <s>, …), so a
// paste out of an older build still arrives whole.

const id = (element: HTMLElement) => element.getAttribute('id');

function headingRule(level: 1 | 2 | 3) {
  return {
    tag: `h${level}`,
    getAttrs: (element: HTMLElement) => ({level, id: id(element), horizontalAlign: declared(element, TEXT_ALIGN)}),
  };
}

export const nodeDOM: Partial<Record<NodeName, NodeDOM>> = {
  paragraph: {
    parseDOM: [{tag: 'p', getAttrs: (element) => ({id: id(element), horizontalAlign: declared(element, TEXT_ALIGN)})}],
    toDOM: (node) => ['p', withAlign({id: node.attrs.id}, node.attrs.horizontalAlign), 0],
  },

  blockquote: {
    parseDOM: [{tag: 'blockquote', getAttrs: (element) => ({id: id(element)})}],
    toDOM: (node) => ['blockquote', {id: node.attrs.id}, 0],
  },

  heading: {
    parseDOM: [headingRule(1), headingRule(2), headingRule(3)],
    toDOM: (node) => [`h${node.attrs.level}`, withAlign({id: node.attrs.id}, node.attrs.horizontalAlign), 0],
  },

  codeblock: {
    parseDOM: [{
      tag: 'pre',
      preserveWhitespace: 'full',
      getAttrs: (element) => ({id: id(element), language: element.getAttribute('codeblock-language')}),
    }],
    toDOM: (node) => ['pre', {'id': node.attrs.id, 'codeblock-language': node.attrs.language}, ['code', 0]],
  },

  image: {
    parseDOM: [{
      tag: 'img[src]',
      getAttrs: (element) => ({
        src: element.getAttribute('src'),
        title: element.getAttribute('title'),
        alt: element.getAttribute('alt'),
        width: imageWidth(element.getAttribute('width')),
      }),
    }],
    toDOM: (node) => ['img', {src: node.attrs.src, alt: node.attrs.alt, title: node.attrs.title, width: node.attrs.width}],
  },

  file: {
    parseDOM: [{
      tag: 'span[file-type]',
      getAttrs: (element) => ({
        url: element.getAttribute('url'),
        type: element.getAttribute('file-type'),
        name: element.getAttribute('name'),
      }),
    }],
    toDOM: (node) => ['span', {'file-type': node.attrs.type, 'url': node.attrs.url, 'name': node.attrs.name}, String(node.attrs.name ?? '')],
  },

  ol: {
    parseDOM: [{
      tag: 'ol',
      getAttrs: (element) => ({
        id: id(element),
        order: element.hasAttribute('start') ? Number(element.getAttribute('start')) : 1,
      }),
    }],
    toDOM: (node) => ['ol', node.attrs.order === 1 ? {id: node.attrs.id} : {id: node.attrs.id, start: node.attrs.order}, 0],
  },

  ul: {
    parseDOM: [{tag: 'ul', getAttrs: (element) => ({id: id(element)})}],
    toDOM: (node) => ['ul', {id: node.attrs.id}, 0],
  },

  li: {
    parseDOM: [{tag: 'li'}],
    toDOM: () => ['li', 0],
  },

  checklist_item: {
    parseDOM: [
      {priority: 51, tag: 'li[type="checklist_item"]', getAttrs: (element) => ({checked: String(element.getAttribute('checked') === 'true')})},
      {priority: 51, tag: 'li[data-checked]', getAttrs: (element) => ({checked: String(element.getAttribute('data-checked') === 'true')})},
    ],
    toDOM: (node) => [
      'li',
      {type: 'checklist_item', checked: String(node.attrs.checked)},
      ['span', {class: 'text-editor-checklist-item__checkbox', contenteditable: 'false'}],
      ['div', {class: 'text-editor-checklist-item__content'}, 0],
    ],
  },

  checklist: {
    parseDOM: [
      {priority: 51, tag: '[type="checklist"]', getAttrs: (element) => ({id: id(element)})},
      {priority: 51, tag: 'ul[data-checklist]'},
    ],
    toDOM: (node) => ['ul', {id: node.attrs.id, type: 'checklist'}, 0],
  },

  table: {
    parseDOM: [{tag: 'table', getAttrs: (element) => ({id: id(element)})}],
    toDOM: (node) => ['table', {id: node.attrs.id}, ['tbody', 0]],
  },

  table_row: {
    parseDOM: [{tag: 'tr'}],
    toDOM: () => ['tr', 0],
  },

  table_cell: {
    parseDOM: [{tag: 'td', getAttrs: cellFromDOM}],
    toDOM: (node) => ['td', cellToDOM(node), 0],
  },

  table_header: {
    parseDOM: [{tag: 'th', getAttrs: cellFromDOM}],
    toDOM: (node) => ['th', cellToDOM(node), 0],
  },

  var: {
    parseDOM: [{tag: 'span[var]', getAttrs: (element) => ({var: element.getAttribute('var')})}],
    toDOM: (node) => ['span', {var: node.attrs.var}, `{${node.attrs.var}}`],
  },

  mention: {
    parseDOM: [
      {
        tag: 'span[mention-type]',
        getAttrs: (element) => ({
          id: element.getAttribute('mention-id'),
          type: element.getAttribute('mention-type'),
          label: element.getAttribute('mention-label'),
          avatarUrl: element.getAttribute('mention-avatar-url'),
        }),
      },
      {
        tag: 'span[data-mention]',
        getAttrs: (element) => {
          const label = element.getAttribute('data-mention-label') ?? element.textContent ?? '';
          return label ? {
            id: element.getAttribute('data-mention-id') ?? '',
            type: element.getAttribute('data-mention'),
            label,
            avatarUrl: element.getAttribute('data-mention-avatar') || null,
            isDone: element.getAttribute('data-mention-done') === 'true',
          } : false;
        },
      },
    ],
    toDOM: (node) => ['span', {
      'mention-type': node.attrs.type,
      'mention-id': node.attrs.id,
      'mention-label': node.attrs.label,
      'mention-avatar-url': node.attrs.avatarUrl ?? '',
    }, String(node.attrs.label ?? '')],
  },

  emoji_image: {
    parseDOM: [{
      priority: 60,
      tag: 'img[data-emoji-name]',
      getAttrs: (element) => {
        const name = element.getAttribute('data-emoji-name');
        const src = element.getAttribute('src') ?? '';
        if (!name || !emojiImageSrc(name, src)) {
          return false;
        }
        return {name, src: HTTP.test(src) ? src : ''};
      },
    }],
    toDOM: (node) => {
      const name = String(node.attrs.name);
      const src = emojiImageSrc(name, node.attrs.src);
      if (!src) {
        return ['span', {'data-emoji-name': name}, `:${name}:`];
      }
      return ['img', {'class': 'emoji-image', 'data-emoji-name': name, 'src': src, 'alt': `:${name}:`}];
    },
  },

  divider: {
    parseDOM: [{tag: 'hr'}],
    toDOM: () => ['hr'],
  },

  br: {
    parseDOM: [{tag: 'br'}],
    toDOM: () => ['br'],
  },

  banner: {
    parseDOM: [
      {tag: 'banner', getAttrs: (element) => ({id: id(element), type: element.getAttribute('type')})},
      {tag: 'div[data-banner]', getAttrs: (element) => ({type: element.getAttribute('data-banner') || 'info'})},
    ],
    toDOM: (node) => ['banner', {id: node.attrs.id, type: node.attrs.type}, 0],
  },

  video: {
    parseDOM: [{
      tag: 'div.text-editor-video',
      getAttrs: (element) => {
        const file = videoFileUrl(element.querySelector('video')?.getAttribute('src'));
        if (file) {
          return {videoUrl: file};
        }
        const inlineIFrameString = videoIframeMarkup(element.querySelector('iframe')?.getAttribute('src'));
        return inlineIFrameString ? {inlineIFrameString} : false;
      },
    }],
    toDOM: (node) => {
      const file = videoFileUrl(node.attrs.videoUrl);
      const fileEmbed = videoEmbedUrl(file);
      if (fileEmbed) {
        return ['div', {class: 'text-editor-video'}, ['iframe', {src: fileEmbed, frameborder: '0', allowfullscreen: ''}]];
      }
      if (file) {
        return ['div', {class: 'text-editor-video'}, ['video', {src: file, controls: ''}]];
      }
      const embed = videoEmbedFromMarkup(node.attrs.inlineIFrameString);
      if (embed) {
        return ['div', {class: 'text-editor-video'}, ['iframe', {src: embed, frameborder: '0', allowfullscreen: ''}]];
      }
      return ['div', {class: 'text-editor-video'}];
    },
  },

  columns: {
    parseDOM: [{
      tag: 'div[data-columns]',
      getAttrs: (element) => ({
        id: id(element),
        columnCount: Number(element.getAttribute('data-column-count')) || 2,
        columnWidths: declared(element, GRID_COLUMNS),
      }),
    }],
    toDOM: (node) => {
      const attrs: Attrs = {
        'id': node.attrs.id,
        'data-columns': '',
        'data-column-count': node.attrs.columnCount,
        'class': 'prosemirror-columns',
      };
      const columnWidths = cssValue(node.attrs.columnWidths, CSS_TRACKS);
      if (columnWidths) {
        attrs.style = `grid-template-columns: ${columnWidths};`;
      }
      return ['div', attrs, 0];
    },
  },

  column: {
    parseDOM: [{tag: 'div[data-column]'}],
    toDOM: () => ['div', {'data-column': ''}, 0],
  },

  table_of_contents: {
    parseDOM: [{tag: 'div[data-table-of-contents]', getAttrs: (element) => ({id: id(element)})}],
    toDOM: (node) => ['div', {'id': node.attrs.id, 'data-table-of-contents': ''}],
  },
};

// --- Marks -------------------------------------------------------------------

export const markDOM: Record<MarkName, MarkDOM> = {
  link: {
    parseDOM: [{
      tag: 'a[href]',
      getAttrs: (element) => ({href: element.getAttribute('href'), title: element.getAttribute('title')}),
    }],
    toDOM: (mark: Mark) => ['a', {href: mark.attrs.href, title: mark.attrs.title, target: '_blank'}, 0],
  },

  em: {
    parseDOM: [{tag: 'i'}, {tag: 'em'}, {style: 'font-style=italic'}],
    toDOM: () => ['em', 0],
  },

  strike: {
    parseDOM: [{tag: 'del'}, {tag: 's'}],
    toDOM: () => ['del', 0],
  },

  underline: {
    parseDOM: [{tag: 'u'}],
    toDOM: () => ['u', 0],
  },

  strong: {
    parseDOM: [
      {tag: 'strong'},
      {tag: 'b', getAttrs: (element) => element.style.fontWeight !== 'normal' && null},
    ],
    toDOM: () => ['strong', 0],
  },

  code: {
    parseDOM: [{tag: 'code'}],
    toDOM: () => ['code', 0],
  },

  discussion: {
    parseDOM: [
      {
        tag: 'span[discussion-id]',
        getAttrs: (element) => ({
          discussionId: element.getAttribute('discussion-id') ?? '',
          resolvedId: element.getAttribute('resolved-id') ?? '',
        }),
      },
      {
        tag: 'span[data-discussion]',
        getAttrs: (element) => ({
          discussionId: element.getAttribute('data-discussion') ?? '',
          resolvedId: element.getAttribute('data-resolved') ?? '',
        }),
      },
    ],
    toDOM: (mark: Mark) => ['span', {
      'discussion-id': mark.attrs.discussionId,
      'resolved-id': mark.attrs.resolvedId,
      'discussion-status': discussionStatus(mark.attrs.discussionId, mark.attrs.resolvedId),
    }, 0],
  },

  styles: {
    parseDOM: [{tag: 'span[data-styles]', getAttrs: stylesFromDOM}],
    toDOM: (mark: Mark) => ['span', stylesToDOM(mark.attrs)] as DOMOutputSpec,
  },
};
