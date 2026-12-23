// `node --test pruebas/red/` llega aquí: corre todos los .test.mjs de la carpeta, también los que se agreguen después.
import { readdirSync } from 'node:fs';
for (const f of readdirSync(new URL('.', import.meta.url)).filter((f) => f.endsWith('.test.mjs')).sort()) await import(new URL(f, import.meta.url));
