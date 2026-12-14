import type {Attrs, MarkType, Node, NodeType, Schema} from 'prosemirror-model';

import {schema as defaultSchema} from './schema.ts';

export interface ValidationError {
  path: string;
  message: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
}

export interface ValidateOptions {
  schema?: Schema;
  strict?: boolean;
}

type Json = Record<string, unknown>;

function isObject(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

interface Check {
  schema: Schema;
  strict: boolean;
  errors: ValidationError[];
}

function checkAttrs(type: NodeType | MarkType, kind: 'node' | 'mark', attrs: unknown, path: string, check: Check): void {
  const {errors} = check;
  const declared = (type.spec.attrs ?? {}) as Record<string, {default?: unknown}>;

  if (attrs !== undefined && !isObject(attrs)) {
    errors.push({path, message: `Attributes of ${kind} "${type.name}" must be an object`});
    return;
  }

  const given = (attrs ?? {}) as Attrs;

  for (const name of Object.keys(given)) {
    if (check.strict && !(name in declared)) {
      errors.push({path, message: `Unknown attribute "${name}" on ${kind} "${type.name}"`});
    }
  }

  for (const [name, spec] of Object.entries(declared)) {
    if (!('default' in spec) && given[name] === undefined) {
      errors.push({path, message: `Missing required attribute "${name}" on ${kind} "${type.name}"`});
    }
  }
}

function checkMarks(marks: unknown, path: string, check: Check): void {
  const {schema, errors} = check;

  if (marks === undefined) {
    return;
  }

  if (!Array.isArray(marks)) {
    errors.push({path, message: 'Marks must be an array'});
    return;
  }

  marks.forEach((mark: unknown, index) => {
    const markPath = `${path}/marks/${index}`;

    if (!isObject(mark) || typeof mark.type !== 'string') {
      errors.push({path: markPath, message: 'Mark must be an object with a string type'});
      return;
    }

    const type = schema.marks[mark.type];
    if (!type) {
      errors.push({path: markPath, message: `Unknown mark type "${mark.type}"`});
      return;
    }

    checkAttrs(type, 'mark', mark.attrs, markPath, check);
  });
}

function checkShape(json: unknown, path: string, check: Check): void {
  const {schema, errors} = check;

  if (!isObject(json) || typeof json.type !== 'string') {
    errors.push({path, message: 'Node must be an object with a string type'});
    return;
  }

  const type = schema.nodes[json.type];
  if (!type) {
    errors.push({path, message: `Unknown node type "${json.type}"`});
    return;
  }

  if (type.isText && (typeof json.text !== 'string' || json.text === '')) {
    errors.push({path, message: 'Text node must have non-empty text'});
  }

  checkAttrs(type, 'node', json.attrs, path, check);
  checkMarks(json.marks, path, check);

  if (json.content === undefined) {
    return;
  }

  if (!Array.isArray(json.content)) {
    errors.push({path, message: 'Content must be an array'});
    return;
  }

  json.content.forEach((child: unknown, index) => {
    checkShape(child, `${path}/content/${index}`, check);
  });
}

function locate(node: Node, path: string): ValidationError {
  for (let index = 0; index < node.childCount; index++) {
    const child = node.child(index);
    try {
      child.check();
    } catch {
      return locate(child, `${path}/content/${index}`);
    }
  }

  try {
    node.check();
  } catch (error) {
    return {path, message: (error as Error).message};
  }

  return {path, message: 'Invalid node'};
}

export function validateDoc(input: unknown, {schema = defaultSchema, strict = true}: ValidateOptions = {}): ValidationResult {
  let json = input;

  if (typeof input === 'string') {
    try {
      json = JSON.parse(input);
    } catch (error) {
      return {valid: false, errors: [{path: '', message: `Invalid JSON: ${(error as Error).message}`}]};
    }
  }

  const errors: ValidationError[] = [];
  checkShape(json, '', {schema, strict, errors});

  if (errors.length === 0 && (json as Json).type !== schema.topNodeType.name) {
    errors.push({path: '', message: `Root node must be "${schema.topNodeType.name}"`});
  }

  if (errors.length > 0) {
    return {valid: false, errors};
  }

  let doc: Node;
  try {
    doc = schema.nodeFromJSON(json);
  } catch (error) {
    return {valid: false, errors: [{path: '', message: (error as Error).message}]};
  }

  try {
    doc.check();
  } catch {
    return {valid: false, errors: [locate(doc, '')]};
  }

  return {valid: true, errors: []};
}
