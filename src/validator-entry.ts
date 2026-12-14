import {validateDoc} from './validate.ts';

(globalThis as {validateDoc?: (input: unknown, strict?: boolean) => ReturnType<typeof validateDoc>}).validateDoc = (input, strict = true) =>
  validateDoc(input, {strict});
