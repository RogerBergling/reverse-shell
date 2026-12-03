import test from 'node:test';
import assert from 'node:assert/strict';

import { ARTICLES, ARTICLE_BY_SLUG, articleBySlug, articleIndex } from '../public/assets/js/data/learn.js';
import { PAYLOADS, LISTENERS, FAMILIES } from '../public/assets/js/data/payloads.js';

test('learning content is unique, complete and navigable', () => {
  assert.ok(ARTICLES.length >= 7);
  const slugs = ARTICLES.map((article) => article.slug);
  assert.equal(new Set(slugs).size, slugs.length);
  for (const article of ARTICLES) {
    assert.equal(typeof article.title, 'string');
    assert.ok(article.summary.length > 20);
    assert.ok(article.minutes > 0);
    assert.ok(article.blocks.length > 2);
    assert.equal(articleBySlug(article.slug), article);
    assert.ok(articleIndex(article.slug) >= 0);
    const ids = article.blocks.filter((block) => block.t === 'h2').map((block) => block.id);
    assert.equal(new Set(ids).size, ids.length);
    for (const id of ids) assert.ok(id, `${article.slug} has a section without an id`);
  }
  assert.equal(ARTICLE_BY_SLUG['ssh-reverse-tunnels'].category, 'SSH');
});

test('every referenced learn slug exists', () => {
  const slugs = new Set(ARTICLES.map((article) => article.slug));
  for (const payload of PAYLOADS) {
    if (payload.docs) assert.ok(slugs.has(payload.docs), `${payload.id} points at missing article ${payload.docs}`);
  }
});

test('payload families match the tab metadata', () => {
  const familyIds = new Set(FAMILIES.map((family) => family.id));
  for (const family of FAMILIES) assert.ok(family.label && family.icon && family.blurb);
  for (const payload of PAYLOADS) assert.ok(familyIds.has(payload.family));
  assert.ok(FAMILIES.some((family) => family.id === 'reverse'));
  assert.ok(FAMILIES.some((family) => family.id === 'ssh') === false, 'SSH is a separate studio, not a payload family');
});

test('listeners are self-describing and safe to present', () => {
  for (const listener of LISTENERS) {
    assert.ok(listener.name.length > 3);
    assert.ok(listener.command.length > 3);
    assert.ok(listener.summary.length > 10);
    assert.ok(Array.isArray(listener.tags));
    assert.ok(Array.isArray(listener.requirements));
    assert.ok(listener.notes.length > 5);
  }
});

test('the catalogue contains no accidental private markers or host-key bypass defaults', () => {
  const blob = JSON.stringify({ PAYLOADS, LISTENERS });
  for (const marker of ['bergling.net', '192.168.7.10', 'private.invalid']) {
    assert.equal(blob.includes(marker), false, `unexpected private marker: ${marker}`);
  }
  assert.equal(blob.includes('StrictHostKeyChecking=no'), false);
});
