import {execFileSync} from 'node:child_process';
import {readdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs';

import * as esbuild from 'esbuild';

rmSync('dist', {recursive: true, force: true});

const shared = {bundle: true, target: 'es2020', logLevel: 'warning'};

await esbuild.build({...shared, entryPoints: ['src/index.ts'], format: 'esm', outfile: 'dist/index.js', external: ['prosemirror-model']});
await esbuild.build({...shared, entryPoints: ['src/index.ts'], format: 'cjs', outfile: 'dist/index.cjs', external: ['prosemirror-model']});
await esbuild.build({...shared, entryPoints: ['src/validator-entry.ts'], format: 'iife', minify: true, outfile: 'dist/validator.iife.js'});

execFileSync('npx', ['tsc', '-p', 'tsconfig.build.json'], {stdio: 'inherit'});

for (const file of readdirSync('dist').filter((name) => name.endsWith('.d.ts'))) {
  const path = `dist/${file}`;
  writeFileSync(path, readFileSync(path, 'utf8').replace(/from '(\.\/[^']+)\.ts'/g, "from '$1.js'"));
}
