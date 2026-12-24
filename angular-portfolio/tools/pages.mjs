// Runs after "npm run build". GitHub Pages only answers addresses that have a file, so each page of the app gets a
// copy of index.html with its own title and description. 404.html opens the app for anything else.
import { readFileSync, writeFileSync } from 'node:fs';

const out = new URL('../dist/angular-portfolio/browser/', import.meta.url);
// Angular writes its own files as "main.js"; "/main.js" also works from an address like /human/.
const index = readFileSync(new URL('index.html', out), 'utf8').replace(/((?:src|href)=")(?!https?:|\/|#|data:)/g, '$1/');
writeFileSync(new URL('index.html', out), index);

const PAGES = [
  { file: 'professional', title: 'My Work | Jaghan Vishwanathan',
    description: 'Experience, education, skills, projects and languages of Jaghan Vishwanathan, full-stack engineer.' },
  { file: 'contact', canonical: 'professional', title: 'Contact | Jaghan Vishwanathan',
    description: 'Write to Jaghan Vishwanathan, full-stack engineer.' },
  { file: 'human', title: 'The Human Side | Jaghan Vishwanathan',
    description: 'What drives Jaghan Vishwanathan outside of software: aviation photography, LEGO and every flight logged.' }
];

/** Replaces exactly one match, so a change to index.html cannot quietly break these pages. */
function swap(html, pattern, value) {
  if ((html.match(new RegExp(pattern, 'g')) ?? []).length !== 1) throw new Error(`pages.mjs: expected one ${pattern} in index.html`);
  return html.replace(pattern, (_, before, after) => before + value + after);
}

for (const { file, title, description, canonical = file } of PAGES) {
  const url = `https://jaghan.com/${canonical}`;
  let html = swap(index, /(<title>)[^<]*(<\/title>)/, title);
  html = swap(html, /(<meta property="og:title" content=")[^"]*(")/, title);
  html = swap(html, /(<meta name="description" content=")[^"]*(")/, description);
  html = swap(html, /(<meta property="og:description" content=")[^"]*(")/, description);
  html = swap(html, /(<link rel="canonical" href=")[^"]*(")/, url);
  html = swap(html, /(<meta property="og:url" content=")[^"]*(")/, url);
  writeFileSync(new URL(`${file}.html`, out), html);
}
writeFileSync(new URL('404.html', out), index.replace('</title>', '</title>\n  <meta name="robots" content="noindex">'));
console.log(`Wrote ${PAGES.map(p => p.file + '.html').join(', ')} and 404.html`);
