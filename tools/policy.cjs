const { createHash } = require('node:crypto');

// Hash the final text, including whitespace, as parsed by the browser.
function inlinePolicy(html) {
  const sources = (pattern) => {
    const hashes = [...html.matchAll(pattern)].map(([,body]) =>
      "'sha256-" + createHash('sha256').update(body.replace(/\r\n?/g, '\n')).digest('base64') + "'");
    if (!hashes.length) throw Error('Missing inline resources');
    return [...new Set(hashes)].join(' ');
  };
  return html
    .replace('@scripts@', sources(/<script>([\s\S]*?)<\/script>/gi))
    .replace('@styles@', sources(/<style\b[^>]*>([\s\S]*?)<\/style>/gi));
}
module.exports = { inlinePolicy };
