import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const html = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
assert.equal(ids.length, new Set(ids).size, 'HTML içinde yinelenen id var.');
for (const id of ['person', 'garment', 'catalogGarment', 'adultConsent', 'try', 'serviceHealth', 'generatedResult', 'downloadResult']) {
  assert.ok(ids.includes(id), `Eksik HTML öğesi: ${id}`);
}
const inline = html.match(/<script>([\s\S]*?)<\/script>/);
assert.ok(inline, 'Satır içi JavaScript bulunamadı.');
new vm.Script(inline[1], { filename: 'public/index.html:inline-script' });
for (const path of ['manifest.webmanifest', 'sw.js', 'icon.svg', 'privacy.html']) {
  await readFile(new URL(`../public/${path}`, import.meta.url));
}
console.log('Giydir.com V14: HTML, temel öğeler, JavaScript sözdizimi ve PWA dosyaları kontrol edildi.');
