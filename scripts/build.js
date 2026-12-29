import { build } from 'esbuild'; import fs from 'node:fs';
fs.mkdirSync('public/fonts', { recursive: true });
for (const [p, l] of [['yatra-one', ['yatra-one-latin-400', 'yatra-one-devanagari-400']], ['mukta', ['mukta-latin-600', 'mukta-latin-800']], ['kalam', ['kalam-latin-700']]]) for (const f of l) fs.copyFileSync(`node_modules/@fontsource/${p}/files/${f}-normal.woff2`, `public/fonts/${f}.woff2`);
const r = await build({ entryPoints: ['client/main.js'], bundle: true, minify: true, format: 'esm', target: 'es2022', outfile: 'public/app.js', metafile: true });
console.log('app.js', Math.round(Object.values(r.metafile.outputs)[0].bytes / 1024), 'KB');
