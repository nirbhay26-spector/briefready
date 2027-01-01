/**
 * BriefReady — Two-Builders View (Ambiguity Interpretations)
 * Generates contrasting Builder A vs Builder B interpretations for key ambiguities.
 * Selections create a proposed decision for human review, never silent confirmation.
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

  function generateInterpretations(analysis) {
    if (!analysis || analysis.isEmpty) return [];

    const cards = [];
    const confirmed = analysis.confirmed || [];
    const unclear = analysis.unclear || [];

    const hasConfirmedTopic = function (key) {
      return confirmed.some(function (c) { return c.topicKey === key && !c.isExclusion; });
    };
    const hasExcludedTopic = function (key) {
      return confirmed.some(function (c) { return c.topicKey === key && c.isExclusion; });
    };
    const findUnclear = function (predicate) {
      return unclear.find(predicate);
    };

    // 1. Business / generic website scope ambiguity (brochure vs e-commerce)
    const businessOrGeneric = confirmed.find(function (c) {
      return c.topicKey === 'project_type_business';
    }) || findUnclear(function (u) { return u.topicKey === 'project_type_website_generic'; });

    if (businessOrGeneric && !hasConfirmedTopic('project_type_ecommerce') && !hasConfirmedTopic('page_count')) {
      cards.push({
        id: 'interp_scope_business',
        title: 'Website Scope: Brochure vs. E-Commerce',
        triggerQuote: businessOrGeneric.quote,
        ambiguityExplanation: 'A "' + businessOrGeneric.quote + '" request does not specify whether visitors only browse information or purchase products online.',
        effortDifference: 'Builder B requires product data modelling, cart state, and payment/order handling (3x–5x more effort).',
        impact: 'High',
        category: 'project_type',
        builderA: {
          label: 'Builder A — Brochure / Showcase',
          summary: 'Single-page business website focused on brand presence and inquiries.',
          bullets: [
            'Single-page business website',
            'Product showcase',
            'Contact information'
          ]
        },
        builderB: {
          label: 'Builder B — Full E-Commerce',
          summary: 'Multi-page online store with full catalogue and checkout.',
          bullets: [
            'Multi-page e-commerce website',
            'Product catalogue',
            'Shopping cart and online payments'
          ]
        },
        selectedOption: null,
        customNote: '',
        decisionStatus: 'unselected'
      });
    }

    // 2. E-commerce without online payments
    if (hasConfirmedTopic('project_type_ecommerce') && hasExcludedTopic('feature_payments')) {
      const ecomItem = confirmed.find(function (c) { return c.topicKey === 'project_type_ecommerce'; });
      cards.push({
        id: 'interp_ecom_no_pay',
        title: 'E-Commerce Flow Without Online Payments',
        triggerQuote: ecomItem ? ecomItem.quote : 'e-commerce without online payments',
        ambiguityExplanation: 'Online payments are excluded, so it is unclear how customers should place orders or inquire about products.',
        effortDifference: 'Builder B adds cart/order-request persistence and email notifications (~1.5x–2x effort).',
        impact: 'High',
        category: 'features',
        builderA: {
          label: 'Builder A — Inquiry-Only Catalogue',
          summary: 'Browsable product catalogue where each product links to a simple inquiry form.',
          bullets: [
            'Filterable product catalogue pages',
            'Per-product inquiry button',
            'No cart state or order database'
          ]
        },
        builderB: {
          label: 'Builder B — Quote / Offline Order Cart',
          summary: 'Customers add items to a basket and submit an order request for manual invoicing.',
          bullets: [
            'Shopping cart without payment gateway',
            'Order summary email to owner & buyer',
            'Manual bank transfer / cash-on-delivery instructions'
          ]
        },
        selectedOption: null,
        customNote: '',
        decisionStatus: 'unselected'
      });
    }

    // 3. Vague timeline ("quickly", "ASAP", "soon")
    const vagueDeadline = findUnclear(function (u) {
      return u.category === 'deadline';
    });
    if (vagueDeadline && !hasConfirmedTopic('delivery_deadline')) {
      cards.push({
        id: 'interp_timeline',
        title: 'Delivery Speed: Rapid Template vs. Custom Build',
        triggerQuote: vagueDeadline.quote,
        ambiguityExplanation: 'The phrase "' + vagueDeadline.quote + '" sets no target date and can mean days vs. weeks depending on build approach.',
        effortDifference: 'Builder B requires custom wireframing, bespoke UI, and multi-round QA (+1–3 weeks).',
        impact: 'High',
        category: 'deadline',
        builderA: {
          label: 'Builder A — Rapid Template Launch',
          summary: 'Pre-built responsive layout customized with client branding for fast delivery.',
          bullets: [
            'Launch in 3–5 business days',
            'Standard pre-tested layout blocks',
            '1 round of text/image adjustments'
          ]
        },
        builderB: {
          label: 'Builder B — Custom Design & Build',
          summary: 'Bespoke layout designed from scratch with tailored interactions and QA.',
          bullets: [
            'Delivery in 2–4 weeks with milestones',
            'Custom wireframe & visual design',
            '2–3 structured revision rounds'
          ]
        },
        selectedOption: null,
        customNote: '',
        decisionStatus: 'unselected'
      });
    }

    // 4. Vague design ("modern", "clean", "professional")
    const vagueDesign = findUnclear(function (u) {
      return u.topicKey === 'design_style';
    });
    if (vagueDesign) {
      cards.push({
        id: 'interp_design',
        title: 'Visual Direction: Minimalist vs. Interactive Brand Experience',
        triggerQuote: vagueDesign.quote,
        ambiguityExplanation: '"' + vagueDesign.quote + '" is subjective and could lead to mismatched visual expectations.',
        effortDifference: 'Builder B adds custom illustrations, motion choreography, and dark/light theming (+30–50% design effort).',
        impact: 'Medium',
        category: 'design',
        builderA: {
          label: 'Builder A — Clean Functional UI',
          summary: 'Crisp typography, neutral palette, and fast-loading standard components.',
          bullets: [
            'Minimalist grid layout',
            'System/Google font pairing',
            'Subtle hover states, zero heavy motion'
          ]
        },
        builderB: {
          label: 'Builder B — Bespoke Brand Showcase',
          summary: 'Distinctive editorial layout with custom visual accents and interactive transitions.',
          bullets: [
            'Custom colour system & typography hierarchy',
            'Scroll/micro-interaction animations',
            'Tailored hero & section compositions'
          ]
        },
        selectedOption: null,
        customNote: '',
        decisionStatus: 'unselected'
      });
    }

    // 5. Uncertain or unspecified blog/CMS
    const unclearBlog = findUnclear(function (u) {
      return u.topicKey === 'feature_blog' || u.topicKey === 'feature_cms';
    });
    if (unclearBlog) {
      cards.push({
        id: 'interp_blog_cms',
        title: 'Blog & Content Updates: Static vs. Self-Managed CMS',
        triggerQuote: unclearBlog.quote,
        ambiguityExplanation: 'It is uncertain whether a blog is in scope and whether the client needs to publish posts independently.',
        effortDifference: 'Builder B adds CMS integration, rich-text formatting, and admin authentication (+25–40% effort).',
        impact: 'Medium',
        category: 'features',
        builderA: {
          label: 'Builder A — Static / Developer-Updated',
          summary: 'Simple static article pages or deferred to Phase 2.',
          bullets: [
            'No database or admin login required',
            'Developer publishes new posts if needed',
            'Lower hosting & maintenance cost'
          ]
        },
        builderB: {
          label: 'Builder B — Full CMS / Self-Service Blog',
          summary: 'Client-editable blog with categories, drafts, and rich media.',
          bullets: [
            'Admin dashboard or headless CMS setup',
            'Client can create/edit/delete posts',
            'Includes editor training & documentation'
          ]
        },
        selectedOption: null,
        customNote: '',
        decisionStatus: 'unselected'
      });
    }

    return cards;
  }

  return {
    generateInterpretations: generateInterpretations
  };
});
