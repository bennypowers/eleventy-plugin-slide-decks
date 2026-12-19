import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseLineAttrs, parseSlides, stringifyAttrMap } from '../lib/parse.js';

test('stringifyAttrMap strips surrounding quotes', () => {
  assert.equal(stringifyAttrMap({ class: "'a'" }), 'class="a"');
  assert.equal(stringifyAttrMap({ class: '"a"' }), 'class="a"');
});

test('stringifyAttrMap escapes embedded quotes', () => {
  assert.equal(stringifyAttrMap({ class: 'a"b' }), 'class="a&quot;b"');
});

test('stringifyAttrMap tolerates undefined values', () => {
  assert.equal(stringifyAttrMap({ foo: undefined }), 'foo=""');
});

test('parseLineAttrs splits data-slide and tag attrs', () => {
  const { tagAttrs, slideAttrs } = parseLineAttrs('# T {data-slide data-slide-tag-name=slidem-slide class=x}');
  assert.equal(slideAttrs.isSlide, true);
  assert.equal(slideAttrs.tagName, 'slidem-slide');
  assert.deepEqual(tagAttrs, { class: 'x' });
});

test('parseLineAttrs handles values containing =', () => {
  const { tagAttrs } = parseLineAttrs('{data-slide style="a=b"}');
  assert.equal(tagAttrs.style, '"a=b"');
});

test('parseLineAttrs does not crash on bare tokens', () => {
  const { tagAttrs } = parseLineAttrs('{data-slide foo}');
  assert.deepEqual(tagAttrs, { foo: '' });
  assert.doesNotThrow(() => stringifyAttrMap(tagAttrs));
});

test('parseLineAttrs parses multiple brace groups', () => {
  const { tagAttrs, slideAttrs } = parseLineAttrs('# T {data-slide} {class=x}');
  assert.equal(slideAttrs.isSlide, true);
  assert.deepEqual(tagAttrs, { class: 'x' });
});

test('parseSlides preserves heading level and title', () => {
  const { slides } = parseSlides('## Title {data-slide}\nbody\n');
  assert.equal(slides.length, 1);
  assert.match(slides[0].content, /^## Title\n/);
});

test('parseSlides supports bare marker lines', () => {
  const { slides } = parseSlides('{data-slide}\n<img src=x>\n');
  assert.equal(slides.length, 1);
  assert.match(slides[0].content, /<img src=x>/);
});

test('parseSlides ignores markers inside code fences', () => {
  const { slides, content } = parseSlides('```\n{data-slide}\n# x\n```\n');
  assert.equal(slides.length, 0);
  assert.match(content, /\{data-slide\}/);
});

test('parseSlides recognizes fences nested in list items', () => {
  const { slides } = parseSlides(
    '- ```js\n  const x = 1\n  ```\n' +
    '## Slide {data-slide}\nbody\n'
  );
  assert.equal(slides.length, 1);
  assert.match(slides[0].content, /^## Slide\n/);
});

test('parseSlides recognizes fences with attr suffixes', () => {
  const { slides } = parseSlides(
    '```bash {.left}\necho hi\n```\n' +
    '## Slide {data-slide}\nbody\n'
  );
  assert.equal(slides.length, 1);
  assert.match(slides[0].content, /^## Slide\n/);
});

test('parseSlides recognizes fences nested in doubly-nested list items', () => {
  const { slides } = parseSlides(
    '- - ```\n  code\n  ```\n' +
    '## Slide {data-slide}\nbody\n'
  );
  assert.equal(slides.length, 1);
  assert.match(slides[0].content, /^## Slide\n/);
});

test('parseSlides ignores list items whose text starts with backticks', () => {
  const { slides } = parseSlides(
    '- ``` is a fence character\n' +
    '## Slide {data-slide}\nbody\n'
  );
  assert.equal(slides.length, 1);
  assert.match(slides[0].content, /^## Slide\n/);
});

test('parseSlides treats non-marker headings as content', () => {
  const { slides, content } = parseSlides('# Intro\n{data-slide}\nbody\n');
  assert.equal(slides.length, 1);
  assert.match(content, /# Intro/);
});

test('parseSlides allows indented headings', () => {
  const { slides } = parseSlides('  # T {data-slide}\n');
  assert.equal(slides.length, 1);
  assert.match(slides[0].content, /^# T\n/);
});