/**
 * BriefReady — Automated Test Suite
 * Run with: node tests/test-cases.js
 */
'use strict';

const assert = require('assert');
const analyzer = require('../js/analyzer.js');
const interpretations = require('../js/interpretations.js');
const questions = require('../js/questions.js');
const brief = require('../js/brief.js');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log('PASS:', name);
  } catch (err) {
    failed += 1;
    console.error('FAIL:', name);
    console.error('  ', err.stack || err.message);
  }
}

function assertQuoteOffsetsValid(analysis) {
  analysis.confirmed.concat(analysis.unclear).forEach(function (item) {
    assert.ok(typeof item.quote === 'string' && item.quote.length > 0, 'Every confirmed/unclear item must have a non-empty quote');
    assert.strictEqual(
      analysis.rawText.slice(item.start, item.end),
      item.quote,
      'Exact slice must match quote for: ' + item.label
    );
  });
}

// 1. Vague request
test('1. "Build a modern website quickly." classifies vague terms as Unclear and nothing as Confirmed', function () {
  const res = analyzer.analyzeRequest('Build a modern website quickly.');
  assert.strictEqual(res.isEmpty, false);
  assert.strictEqual(res.confirmed.length, 0);
  assert.ok(res.unclear.some(function (u) { return u.vagueTerm === 'modern'; }));
  assert.ok(res.unclear.some(function (u) { return u.vagueTerm === 'quickly'; }));
  assert.ok(res.unclear.some(function (u) { return u.topicKey === 'project_type_website_generic'; }));
  assert.ok(res.missing.some(function (m) { return m.category === 'budget'; }));
  assertQuoteOffsetsValid(res);
});

// 2. Clear portfolio request
test('2. "Create a five-page portfolio website with a contact form within 10 days." extracts 4 Confirmed items', function () {
  const res = analyzer.analyzeRequest('Create a five-page portfolio website with a contact form within 10 days.');
  assertQuoteOffsetsValid(res);
  const topics = res.confirmed.map(function (c) { return c.topicKey; });
  assert.ok(topics.includes('project_type_portfolio'));
  assert.ok(topics.includes('page_count'));
  assert.ok(topics.includes('feature_contact_form'));
  assert.ok(topics.includes('delivery_deadline'));
});

// 3. Negation handling
test('3. "I need an e-commerce website, but no online payments." respects negation', function () {
  const res = analyzer.analyzeRequest('I need an e-commerce website, but no online payments.');
  assertQuoteOffsetsValid(res);
  const ecom = res.confirmed.find(function (c) { return c.topicKey === 'project_type_ecommerce'; });
  const pay = res.confirmed.find(function (c) { return c.topicKey === 'feature_payments'; });
  assert.ok(ecom && !ecom.isExclusion, 'E-commerce should be confirmed');
  assert.ok(pay && pay.isExclusion === true, 'Payments must be marked as excluded, not required');

  const deliv = brief.buildDeliverablesList(res, []);
  assert.ok(
    !deliv.confirmed.some(function (d) { return /payment/i.test(d.text); }),
    'Payment gateway must NOT appear in confirmed deliverables'
  );
});

// 4. Uncertainty handling
test('4. "Maybe add a blog if the budget allows." classifies blog as Unclear, never Confirmed', function () {
  const res = analyzer.analyzeRequest('Maybe add a blog if the budget allows.');
  assertQuoteOffsetsValid(res);
  assert.ok(!res.confirmed.some(function (c) { return c.topicKey === 'feature_blog'; }));
  assert.ok(res.unclear.some(function (u) { return u.topicKey === 'feature_blog'; }));
});

// 5. Empty requests
test('5. Empty and whitespace-only requests return isEmpty: true', function () {
  const r1 = analyzer.analyzeRequest('');
  const r2 = analyzer.analyzeRequest('   \n\t  ');
  assert.strictEqual(r1.isEmpty, true);
  assert.strictEqual(r2.isEmpty, true);
  assert.strictEqual(interpretations.generateInterpretations(r1).length, 0);
  assert.strictEqual(questions.generateQuestions(r1).length, 0);
  assert.strictEqual(brief.generateBrief(r1, []), null);
});

// 6. Long multiline request
test('6. Multiline request preserves exact character offsets across newlines', function () {
  const text = [
    'We are launching a local fitness studio and need a web platform.',
    '',
    'Must-haves:',
    '- Home page, Pricing page, and Contact page',
    '- Booking system for classes',
    '- User accounts for members',
    '',
    'Nice to have: maybe add a blog and newsletter signup.',
    'No dark mode needed. Budget around $3,500, ideally launch within 4 weeks on Vercel.'
  ].join('\n');

  const res = analyzer.analyzeRequest(text);
  assertQuoteOffsetsValid(res);
  assert.ok(res.confirmed.some(function (c) { return c.topicKey === 'feature_booking'; }));
  assert.ok(res.confirmed.some(function (c) { return c.topicKey === 'feature_auth'; }));
  assert.ok(res.confirmed.some(function (c) { return c.topicKey === 'budget_amount'; }));
  assert.ok(res.confirmed.some(function (c) { return c.topicKey === 'delivery_deadline'; }));
  assert.ok(res.confirmed.some(function (c) { return c.topicKey === 'hosting_platform'; }));
  const darkMode = res.confirmed.find(function (c) { return c.topicKey === 'design_dark_mode'; });
  assert.ok(darkMode && darkMode.isExclusion === true, 'No dark mode needed should be exclusion');
});

// 7. Conflicting client replies
test('7. Client reply analyser detects conflicts and never mutates original analysis', function () {
  const orig = analyzer.analyzeRequest('I need an e-commerce website, but no online payments. Delivery within 10 days.');
  const origConfirmedCount = orig.confirmed.length;

  const reply = analyzer.analyzeReply(
    orig,
    'Actually we changed our mind — we need Stripe online payments, and delivery within 5 days.'
  );

  assert.strictEqual(orig.confirmed.length, origConfirmedCount, 'Original analysis must not be mutated');
  assert.ok(reply.conflicts.length >= 2, 'Should detect both payment exclusion conflict and deadline conflict');
  assert.ok(reply.suggestions.every(function (s) { return s.status === 'pending'; }));
});

// 8. HTML / malicious script input
test('8. Malicious HTML/script input is handled as plain text without errors', function () {
  const malicious = '<script>alert("xss")</script> Build a 3-page portfolio website <img src=x onerror=alert(1)> within 7 days.';
  const res = analyzer.analyzeRequest(malicious);
  assertQuoteOffsetsValid(res);
  assert.ok(res.confirmed.some(function (c) { return c.topicKey === 'project_type_portfolio'; }));
});

// 9. Two-Builders View
test('9. Two-Builders View generates Builder A & B for vague clothing business request', function () {
  const res = analyzer.analyzeRequest('Build a modern website for my clothing business.');
  const cards = interpretations.generateInterpretations(res);
  assert.ok(cards.length >= 1);
  const scopeCard = cards.find(function (c) { return c.id === 'interp_scope_business'; });
  assert.ok(scopeCard, 'Should generate Brochure vs E-commerce comparison card');
  assert.strictEqual(scopeCard.decisionStatus, 'unselected');
  assert.strictEqual(scopeCard.impact, 'High');
});

// 10. Brief & Questions invariants
test('10. Brief marks unresolved fields as "To be confirmed." and questions are deduplicated', function () {
  const res = analyzer.analyzeRequest('Build a modern website quickly.');
  const b = brief.generateBrief(res, []);
  const budgetSec = b.find(function (s) { return s.id === 'budget_timeline'; });
  assert.ok(budgetSec.content.includes(brief.TBC));

  const qs = questions.generateQuestions(res);
  const texts = qs.map(function (q) { return q.question; });
  assert.strictEqual(new Set(texts).size, texts.length, 'Questions must be deduplicated');
  assert.strictEqual(qs[0].impact, 'High', 'Highest priority questions should come first');
});

console.log('\nTest summary: ' + passed + ' passed, ' + failed + ' failed.');
if (failed > 0) process.exit(1);
