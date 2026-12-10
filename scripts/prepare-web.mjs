import { build } from 'esbuild';
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';

await mkdir('www', { recursive: true });
await cp('static', 'www/static', { recursive: true });

await build({
  entryPoints: ['static/app.js'],
  outfile: 'www/static/app.bundle.js',
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: 'es2020',
});

let html = await readFile('static/index.html', 'utf8');
html = html.replace('</head>', '<meta name="mobile-web-app-capable" content="yes"></head>');
const sourceScript = '<script src="/static/app.js"></script>';
if (!html.includes(sourceScript)) throw new Error('Could not find static/app.js script tag in index.html');
html = html.replace(sourceScript, '<script src="/static/app.bundle.js"></script>');
await writeFile('www/index.html', html);
console.log('Prepared MP3 Wolf web assets and bundled Capacitor plugins.');
