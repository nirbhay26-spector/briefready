/**
 * BriefReady — Prioritised Client Question Generator
 * Generates non-duplicate, high-signal clarification questions from Unclear & Missing items.
 */
(function (root, factory) {
  // Bundlers define `module` in the browser too, so rule out a browser first.
  if (typeof window === 'undefined' && typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.BriefReady = root.BriefReady || {};
    Object.assign(root.BriefReady, factory());
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const IMPACT_ORDER = { High: 1, Medium: 2, Low: 3 };

  const QUESTION_TEMPLATES = {
    project_type_missing: {
      question: 'What is the primary goal of the website (e.g., informational brochure, portfolio, booking site, or online store)?',
      impact: 'High',
      reason: 'Defines the entire architecture, tech stack, and effort estimate.'
    },
    project_type_website_generic: {
      question: 'What type of website do you need (e.g., a simple business brochure, portfolio, or an online store)?',
      impact: 'High',
      reason: 'Clarifies core scope before estimating pages and features.'
    },
    pages_missing: {
      question: 'How many pages are required, and what should each page cover (e.g., Home, About, Services, Contact)?',
      impact: 'High',
      reason: 'Page count directly drives design, content, and development hours.'
    },
    budget_missing: {
      question: 'What is your expected budget?',
      impact: 'High',
      reason: 'Determines whether to propose a template-based or custom-built solution.'
    },
    budget_amount: {
      question: 'What is your expected budget?',
      impact: 'High',
      reason: 'Replaces subjective terms like "affordable" with a concrete range.'
    },
    deadline_missing: {
      question: 'What is the exact delivery deadline?',
      impact: 'High',
      reason: 'Needed to plan milestones, availability, and realistic scope.'
    },
    delivery_deadline: {
      question: 'What is the exact delivery deadline?',
      impact: 'High',
      reason: 'Clarifies ambiguous timing like "quickly" or "ASAP" into a target date.'
    },
    feature_payments: {
      question: 'Do you require online payments?',
      impact: 'High',
      reason: 'Payment gateways add compliance, testing, and backend/webhook complexity.'
    },
    feature_blog: {
      question: 'Should the blog be included in Phase 1, and do you need an admin panel to publish posts yourself?',
      impact: 'Medium',
      reason: 'Resolves conditional "maybe" scope and CMS requirements.'
    },
    content_missing: {
      question: 'Who will provide images and written content?',
      impact: 'Medium',
      reason: 'Content delays are the #1 cause of missed project deadlines.'
    },
    hosting_missing: {
      question: 'Do you already have a domain name and hosting provider, or should we set those up for you?',
      impact: 'Medium',
      reason: 'Determines deployment target and recurring hosting responsibilities.'
    },
    design_style: {
      question: 'Can you share 2–3 example websites whose visual style you like, plus any brand colours or logo?',
      impact: 'Medium',
      reason: 'Translates subjective design words ("modern", "clean") into concrete references.'
    },
    complexity_scope: {
      question: 'When you say "simple", which core features are essential for launch and what can wait for later?',
      impact: 'Medium',
      reason: 'Aligns expectations on MVP vs. nice-to-have features.'
    },
    usability_scope: {
      question: 'Are there specific accessibility standards (e.g., WCAG) or user flows you want prioritised?',
      impact: 'Low',
      reason: 'Clarifies measurable UX expectations.'
    },
    acceptance_missing: {
      question: 'How many rounds of revisions do you expect, and what criteria will confirm the project is ready for launch?',
      impact: 'Low',
      reason: 'Prevents endless revision cycles and defines project sign-off.'
    },
    open_ended_scope: {
      question: 'You mentioned "etc." — could you list every specific feature you expect so nothing is assumed?',
      impact: 'High',
      reason: 'Closes open-ended scope before quoting.'
    }
  };

  function generateQuestions(analysis) {
    if (!analysis || analysis.isEmpty) return [];

    const confirmed = analysis.confirmed || [];
    const unclear = analysis.unclear || [];
    const missing = analysis.missing || [];

    const questions = [];
    const seenKeys = new Set();

    const isConfirmedTopic = function (topicKey) {
      return confirmed.some(function (c) { return c.topicKey === topicKey; });
    };

    const addQuestion = function (key, template, sourceItem) {
      if (!template || seenKeys.has(key)) return;
      seenKeys.add(key);
      questions.push({
        id: 'q_' + key,
        key: key,
        question: template.question,
        impact: template.impact,
        reason: template.reason,
        category: sourceItem.category,
        sourceStatus: sourceItem.status,
        sourceLabel: sourceItem.label
      });
    };

    // Process unclear items first (often highest ambiguity)
    unclear.forEach(function (u) {
      const key = u.topicKey;
      // Don't ask if a confirmed item already answers this exact topic
      if (isConfirmedTopic(key) && key !== 'design_style') return;
      const tpl = QUESTION_TEMPLATES[key];
      if (tpl) {
        addQuestion(key, tpl, u);
      } else {
        addQuestion('custom_' + u.id, {
          question: 'Could you clarify what you mean by "' + u.quote + '"?',
          impact: 'Medium',
          reason: u.reason || 'Ambiguous requirement needs clarification.'
        }, u);
      }
    });

    // Process missing items
    missing.forEach(function (m) {
      const key = m.topicKey;
      // Avoid asking budget_missing if budget_amount already queued
      if (key === 'budget_missing' && seenKeys.has('budget_amount')) return;
      if (key === 'deadline_missing' && seenKeys.has('delivery_deadline')) return;
      if (key === 'project_type_missing' && seenKeys.has('project_type_website_generic')) return;

      const tpl = QUESTION_TEMPLATES[key];
      if (tpl) {
        addQuestion(key, tpl, m);
      }
    });

    // Ask about online payments if e-commerce or business website is mentioned without any payment decision
    const mentionsStoreOrBiz = confirmed.some(function (c) {
      return c.topicKey === 'project_type_ecommerce' || c.topicKey === 'project_type_business';
    });
    if (mentionsStoreOrBiz && !isConfirmedTopic('feature_payments') && !unclear.some(function (u) { return u.topicKey === 'feature_payments'; })) {
      addQuestion('feature_payments', QUESTION_TEMPLATES.feature_payments, {
        category: 'features',
        status: 'missing',
        label: 'Online payment requirement not stated'
      });
    }

    // Sort by High -> Medium -> Low
    questions.sort(function (a, b) {
      return (IMPACT_ORDER[a.impact] || 9) - (IMPACT_ORDER[b.impact] || 9);
    });

    return questions;
  }

  function formatQuestionsForCopy(questions) {
    if (!questions || !questions.length) return '';
    return questions.map(function (q, idx) {
      return (idx + 1) + '. [' + q.impact + ' Priority] ' + q.question;
    }).join('\n');
  }

  return {
    generateQuestions: generateQuestions,
    formatQuestionsForCopy: formatQuestionsForCopy
  };
});
