import camelcase from 'camelcase';

/**
 * Stringify an attr map into `k="v"` pairs, stripping surrounding quotes and
 * escaping any embedded double quotes.
 * @param {Record<string, string>} attrs
 * @returns {string}
 */
export const stringifyAttrMap = attrs => Object.entries(attrs)
  .map(([k, v]) => `${k}="${String(v ?? '')
    .replace(/^(?:'|")(.*)(?:'|")$/, '$1')
    .replace(/"/g, '&quot;')}"`)
  .join(" ");

/**
 * Parse every `{...}` attr group on a line into tag attrs and slide attrs.
 * Handles multiple brace groups and values containing `=`.
 * @param {string} line
 */
export const parseLineAttrs = line => {
  const acc = { tagAttrs: {}, slideAttrs: {} };
  for (const m of line.matchAll(/\{([^}]+)\}/g)) {
    for (const x of m[1].split(' ').filter(Boolean)) {
      const [key, ...rest] = x.split('=');
      const val = rest.join('=');
      if (key.startsWith('data-slide')) {
        acc.slideAttrs.isSlide = true;
        const k = key.replace(/^data-slide-?/, '');
        if (k) acc.slideAttrs[camelcase(k)] = val;
      } else {
        acc.tagAttrs[camelcase(key)] = val;
      }
    }
  }
  return acc;
};

/**
 * Split a single-file deck's raw input into a preamble and a list of slides.
 * Fence-aware: `#` headings and `{...data-slide...}` markers inside code
 * fences are treated as content.
 * @param {string} rawInput
 */
export const parseSlides = rawInput => {
  const lines = rawInput.split("\n");
  const slides = [];
  let current = null;
  let content = '';
  let inFence = false;

  for (const line of lines) {
    if (/^\s*(?:(?:[-*+]|\d+[.)])\s*)*(```|~~~)(\s*[^\s{]+)?(\s*\{[^}]*\})?\s*$/.test(line)) inFence = !inFence;
    const isHeading = !inFence && /^\s*#/.test(line);
    // A bare `{...data-slide...}` line starts a slide without a heading
    const isSlideMarker = !isHeading && !inFence && /^\s*\{[^}]*\bdata-slide\b[^}]*\}\s*$/.test(line);
    if (isHeading || isSlideMarker) {
      const { slideAttrs: { isSlide, tagName, ...slideAttrs }, tagAttrs } = parseLineAttrs(line);
      if (isSlide) {
        if (current) slides.push(current);
        if (isHeading) {
          const headingMatch = line.match(/^\s*(#+)\s+(.*)/);
          const headingLevel = headingMatch?.[1] || '#';
          const titleText = headingMatch?.[2]?.replace(/\{[^}]+\}/g, '').trim() || '';
          const attrStr = stringifyAttrMap(tagAttrs);
          current = { tagName, attrs: slideAttrs, content: `${headingLevel} ${titleText}${attrStr ? ` {${attrStr}}` : ''}\n` };
        } else {
          current = { tagName, attrs: slideAttrs, content: '' };
        }
      } else if (current) {
        current.content += line + "\n";
      } else {
        content += line + "\n";
      }
    } else if (current) {
      current.content += line + "\n";
    } else {
      content += line + "\n";
    }
  }

  if (current) slides.push(current);
  return { content, slides };
};