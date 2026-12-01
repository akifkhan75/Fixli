import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { build, markdownToHtml } from './build-legal.mjs';

const docs = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../docs/legal');

test('markdown becomes safe, readable html', () => {
  const html = markdownToHtml('# Title\n\nHello **bold** & <script>alert(1)</script>\n\n- one\n- two\n\n1. first\n\n> note [Company name]');
  assert.match(html, /<h1>Title<\/h1>/);
  assert.match(html, /<strong>bold<\/strong> &amp; &lt;script&gt;/);
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /<ul>\s*<li>one<\/li>\s*<li>two<\/li>\s*<\/ul>/);
  assert.match(html, /<ol>\s*<li>first<\/li>\s*<\/ol>/);
  assert.match(html, /<mark[^>]*>\[Company name\]<\/mark>/);
});

test('all six pages are written (English and Urdu)', () => {
  assert.equal(build(), 6);
});

const legalFiles = () => readdirSync(docs).filter((n) => n.endsWith('.md') && n !== 'README.md');
const read = (f) => readFileSync(path.join(docs, f), 'utf8');

test('the legal texts do not promise things the product does not do', () => {
  // People check IDs; no marketing; Fixli does not rule on compensation (doc 27 F8.3).
  const forbidden = [/\bOCR\b/i, /payment gateway/i, /marketing communications/i, /Payments can be made via/i, /binding decision regarding refunds/i];
  for (const f of legalFiles()) {
    for (const re of forbidden) assert.doesNotMatch(read(f), re, `${f} says ${re}`);
  }
});

test('the legal texts do not deny what projects do', () => {
  // Card money is held for project stages (doc 30): the older "cash only, nothing held" wording is false.
  const stale = [/Cash only/i, /no card payment/i, /no wallet and no escrow/i, /does not take or hold your money/i, /we do not hold money/i, /صرف نقد/];
  for (const f of legalFiles()) {
    for (const re of stale) assert.doesNotMatch(read(f), re, `${f} still says ${re}`);
  }
});

test('repair jobs are described as cash only, and projects are covered in both languages', () => {
  assert.match(read('terms-of-service.md'), /Fixli does not take, hold or refund money for repair jobs/);
  assert.match(read('terms-of-service.md'), /### Projects: paid stage by stage[\s\S]*held by Fixli[\s\S]*\[7 days\][\s\S]*refund/);
  assert.match(read('privacy-policy.md'), /Repair jobs are paid in cash[\s\S]*Project stages/);
  assert.match(read('terms-of-service.ur.md'), /### پروجیکٹ[\s\S]*7 دن/);
  assert.match(read('privacy-policy.ur.md'), /پروجیکٹ کے مراحل/);
});

test('there is exactly one terms file per language', () => {
  const names = readdirSync(docs).filter((n) => /^terms/.test(n)).sort();
  assert.deepEqual(names, ['terms-of-service.md', 'terms-of-service.ur.md']);
});
