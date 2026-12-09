import assert from 'node:assert/strict';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

// Run on the Pages artifact after the site's normal build and validation.
const token = process.env.CLOUDFLARE_WEB_ANALYTICS_TOKEN?.trim();
if (!token) {
  console.log('Cloudflare Web Analytics is disabled (no site token configured).');
} else {
  assert.match(token, /^[a-f0-9]{32}$/i, 'Expected the public site token from data-cf-beacon.');
  const root = 'site';
  const source = 'https://static.cloudflareinsights.com/beacon.min.js';
  const tag = `<script type="module" src="${source}" data-cf-beacon='{"token":"${token}"}'></script>`;

  async function install(directory) {
    let count = 0;
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const file = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        // The responsive loader fetches these fragments into the public page.
        if (file !== path.join(root, '_mobile')) count += await install(file);
      } else if (entry.isFile() && entry.name.endsWith('.html')) {
        const html = await readFile(file, 'utf8');
        if (html.includes(source)) {
          assert(html.includes(tag) && html.split(source).length === 2, `Conflicting beacon in ${file}`);
        } else {
          assert(html.includes('</body>'), `Missing </body> in ${file}`);
          await writeFile(file, html.replace('</body>', tag + '\n</body>'));
        }
        count++;
      }
    }
    return count;
  }
  const count = await install(root);
  assert(count > 0, 'Expected at least one public HTML page.');
  console.log(`Installed Cloudflare Web Analytics on ${count} public pages.`);
}
