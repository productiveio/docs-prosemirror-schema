import {Schema} from 'prosemirror-model';
import type {MarkSpec, NodeSpec} from 'prosemirror-model';

import {markDOM, nodeDOM} from './dom.ts';
import {marks as modelMarks, nodes as modelNodes} from './spec.ts';
import type {MarkName, NodeName} from './spec.ts';

/** Every Docs node spec: the wire model with its one HTML representation. */
export const nodes = Object.fromEntries(
  Object.entries(modelNodes).map(([name, spec]) => [name, {...spec, ...nodeDOM[name as NodeName]}]),
) as Record<NodeName, NodeSpec>;

/** Every Docs mark spec: the wire model with its one HTML representation. */
export const marks = Object.fromEntries(
  Object.entries(modelMarks).map(([name, spec]) => [name, {...spec, ...markDOM[name as MarkName]}]),
) as Record<MarkName, MarkSpec>;

export const schema = new Schema<NodeName, MarkName>({nodes, marks});
