import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateOpenApiDocument } from '../src/docs/openapi.js';

const out = resolve(dirname(fileURLToPath(import.meta.url)), '../../docs/openapi.json');
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(generateOpenApiDocument(), null, 2) + '\n');
console.log(`Wrote ${out}`);
