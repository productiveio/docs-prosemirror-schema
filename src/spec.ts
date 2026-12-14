import type {MarkSpec, NodeSpec} from 'prosemirror-model';

const tableCellAttrs = {
  colspan: {default: 1},
  rowspan: {default: 1},
  colwidth: {default: null},
  background: {default: null},
  horizontalAlign: {default: null},
  verticalAlign: {default: null},
};

export const nodes = {
  doc: {
    content: 'block+',
  },

  paragraph: {
    content: 'inline*',
    group: 'block',
    attrs: {
      id: {default: null},
      horizontalAlign: {default: null},
    },
  },

  blockquote: {
    content: 'block+',
    group: 'block',
    defining: true,
    attrs: {id: {default: null}},
  },

  heading: {
    content: 'inline*',
    group: 'block',
    defining: true,
    attrs: {
      level: {default: 1},
      id: {default: null},
      horizontalAlign: {default: null},
    },
  },

  codeblock: {
    content: 'text*',
    marks: 'discussion',
    group: 'block',
    code: true,
    defining: true,
    attrs: {
      id: {default: null},
      language: {default: null},
    },
  },

  text: {
    group: 'inline',
  },

  image: {
    inline: true,
    attrs: {
      src: {default: null},
      alt: {default: null},
      title: {default: null},
      width: {default: null},
    },
    group: 'inline',
    draggable: true,
  },

  file: {
    atom: true,
    isolating: true,
    draggable: true,
    group: 'block',
    content: 'text*',
    attrs: {
      url: {default: null},
      name: {default: null},
      type: {default: null},
    },
  },

  ol: {
    content: 'li+',
    group: 'block',
    attrs: {
      id: {default: null},
      order: {default: 1},
    },
  },

  ul: {
    content: 'li+',
    group: 'block',
    attrs: {id: {default: null}},
  },

  li: {
    content: 'paragraph block*',
    defining: true,
  },

  checklist_item: {
    attrs: {
      checked: {default: false},
    },
    content: 'paragraph block*',
    defining: true,
  },

  checklist: {
    group: 'block',
    content: 'checklist_item+',
    attrs: {id: {default: null}},
  },

  table: {
    content: 'table_row+',
    tableRole: 'table',
    isolating: true,
    group: 'block',
    attrs: {id: {default: null}},
  },

  table_row: {
    content: '(table_cell | table_header)*',
    tableRole: 'row',
  },

  table_cell: {
    content: 'block+',
    attrs: tableCellAttrs,
    tableRole: 'cell',
    isolating: true,
  },

  table_header: {
    content: 'block+',
    attrs: tableCellAttrs,
    tableRole: 'header_cell',
    isolating: true,
  },

  var: {
    inline: true,
    atom: true,
    isolating: true,
    selectable: false,
    attrs: {
      var: {},
    },
    group: 'inline',
  },

  mention: {
    inline: true,
    atom: true,
    isolating: true,
    selectable: false,
    attrs: {
      id: {},
      type: {},
      label: {},
      avatarUrl: {default: null},
      isDone: {default: false},
      isRootPage: {default: false},
    },
    group: 'inline',
    content: 'text*',
  },

  emoji_image: {
    inline: true,
    atom: true,
    group: 'inline',
    selectable: true,
    draggable: false,
    attrs: {
      name: {default: ''},
      src: {default: ''},
    },
  },

  divider: {
    selectable: true,
    draggable: true,
    defining: true,
    group: 'block',
  },

  br: {
    defining: true,
    inline: true,
    group: 'inline',
    selectable: false,
  },

  banner: {
    content: 'block+',
    group: 'block',
    defining: true,
    attrs: {
      id: {default: null},
      type: {default: 'info'},
    },
  },

  video: {
    defining: false,
    group: 'block',
    attrs: {
      inlineIFrameString: {default: null},
      videoUrl: {default: null},
    },
  },

  columns: {
    content: 'column{2,5}',
    group: 'block',
    defining: true,
    isolating: true,
    attrs: {
      id: {default: null},
      columnCount: {default: 2},
      columnWidths: {default: null},
    },
  },

  column: {
    content: 'block+',
    group: 'column',
    defining: true,
    isolating: true,
  },

  table_of_contents: {
    atom: true,
    isolating: true,
    selectable: true,
    draggable: false,
    group: 'block',
    attrs: {id: {default: null}},
  },
} satisfies Record<string, NodeSpec>;

export const marks = {
  link: {
    attrs: {
      href: {},
      title: {default: null},
    },
    inclusive: false,
    spanning: false,
  },

  em: {},

  strike: {},

  underline: {},

  strong: {},

  code: {},

  discussion: {
    attrs: {
      discussionId: {default: ''},
      resolvedId: {default: ''},
    },
    inclusive: false,
    spanning: false,
  },

  styles: {
    attrs: {
      fontSize: {default: ''},
      fontWeight: {default: ''},
      textAlign: {default: ''},
      color: {default: ''},
      backgroundColor: {default: ''},
      whiteSpace: {default: ''},
    },
  },
} satisfies Record<string, MarkSpec>;

export type NodeName = keyof typeof nodes;
export type MarkName = keyof typeof marks;
