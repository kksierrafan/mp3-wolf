import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';

await mkdir('www', { recursive: true });
await cp('static', 'www/static', { recursive: true });
let html = await readFile('static/index.html', 'utf8');
html = html.replace('</head>', '<meta name="mobile-web-app-capable" content="yes"></head>');
await writeFile('www/index.html', html);
console.log('Prepared bundled MP3 Wolf web assets.');
