import {Schema} from 'prosemirror-model';
import type {MarkSpec, NodeSpec} from 'prosemirror-model';

import {marks, nodes} from './spec.ts';
import type {MarkName, NodeName} from './spec.ts';

export const NODE_VIEW_KEYS = [
  'parseDOM',
  'toDOM',
  'leafText',
  'selectable',
  'draggable',
  'defining',
  'definingAsContext',
  'definingForContent',
  'isolating',
  'whitespace',
] as const;

export const MARK_VIEW_KEYS = ['parseDOM', 'toDOM'] as const;

export type NodeView = Pick<NodeSpec, (typeof NODE_VIEW_KEYS)[number]>;
export type MarkView = Pick<MarkSpec, (typeof MARK_VIEW_KEYS)[number]>;

export interface ViewLayer {
  nodes?: Partial<Record<NodeName, NodeView>>;
  marks?: Partial<Record<MarkName, MarkView>>;
}

function merge<Spec extends object>(
  kind: string,
  base: Record<string, Spec>,
  view: Record<string, object | undefined> | undefined,
  allowed: readonly string[],
): Record<string, Spec> {
  if (!view) {
    return base;
  }

  for (const name of Object.keys(view)) {
    if (!(name in base)) {
      throw new Error(`View layer names unknown ${kind} "${name}"`);
    }
    for (const key of Object.keys(view[name] ?? {})) {
      if (!allowed.includes(key)) {
        throw new Error(`View layer may not set "${key}" on ${kind} "${name}"`);
      }
    }
  }

  return Object.fromEntries(
    Object.entries(base).map(([name, spec]) => [name, {...spec, ...view[name]}]),
  );
}

export function createSchema(view: ViewLayer = {}): Schema<NodeName, MarkName> {
  return new Schema<NodeName, MarkName>({
    nodes: merge<NodeSpec>('node', nodes, view.nodes, NODE_VIEW_KEYS) as Record<NodeName, NodeSpec>,
    marks: merge<MarkSpec>('mark', marks, view.marks, MARK_VIEW_KEYS) as Record<MarkName, MarkSpec>,
  });
}

export const schema = createSchema();
