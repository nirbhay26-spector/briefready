/**
 * BriefReady — Rules, Patterns, Dictionaries & Sample Data
 * Pure client-side rule definitions for requirement extraction,
 * vagueness detection, negation/uncertainty handling, and examples.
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

  const CATEGORIES = {
    project_type: { id: 'project_type', label: 'Project Type & Objective', priority: 1 },
    pages: { id: 'pages', label: 'Pages & Deliverables', priority: 2 },
    features: { id: 'features', label: 'Features & Functionality', priority: 3 },
    design: { id: 'design', label: 'Design Preferences', priority: 4 },
    budget: { id: 'budget', label: 'Budget', priority: 1 },
    deadline: { id: 'deadline', label: 'Deadline & Timeline', priority: 1 },
    content: { id: 'content', label: 'Content Responsibilities', priority: 2 },
    hosting: { id: 'hosting', label: 'Hosting & Domain', priority: 3 },
    technical: { id: 'technical', label: 'Technical Constraints', priority: 3 },
    acceptance: { id: 'acceptance', label: 'Acceptance Criteria', priority: 4 }
  };

  const NEGATION_REGEX = /\b(no|not|without|don't|do not|doesn't|does not|won't|will not|exclude|excluding|except|never|skip|avoid|none|neither|no need for|don't need|do not need)\b/i;

  const UNCERTAINTY_REGEX = /\b(maybe|perhaps|possibly|might|could|may\b|if budget allows|if the budget allows|if possible|not sure|unsure|uncertain|considering|thinking about|optional|nice to have|stretch goal|hopefully|tbd|to be decided|depends|we'll see|would be nice)\b/i;

  const VAGUE_TERMS = [
    { term: 'modern', regex: /\bmodern\b/i, category: 'design', topicKey: 'design_style', reason: '"Modern" is subjective — could mean minimalist typography, dark SaaS UI, or rich motion design.' },
    { term: 'simple', regex: /\bsimple\b/i, category: 'design', topicKey: 'complexity_scope', reason: '"Simple" does not define exact page count, feature depth, or visual style.' },
    { term: 'clean', regex: /\bclean\b/i, category: 'design', topicKey: 'design_style', reason: '"Clean" is a subjective visual preference without concrete layout or brand references.' },
    { term: 'professional', regex: /\bprofessional\b/i, category: 'design', topicKey: 'design_style', reason: '"Professional" varies by industry and does not specify tone, branding, or layout.' },
    { term: 'user-friendly', regex: /\buser[- ]friendly\b/i, category: 'design', topicKey: 'usability_scope', reason: '"User-friendly" lacks measurable UX or accessibility criteria.' },
    { term: 'affordable', regex: /\baffordable\b/i, category: 'budget', topicKey: 'budget_amount', reason: '"Affordable" does not state a numeric budget range.' },
    { term: 'cheap', regex: /\bcheap\b/i, category: 'budget', topicKey: 'budget_amount', reason: '"Cheap" is relative and does not define a workable budget.' },
    { term: 'reasonable', regex: /\breasonable\b/i, category: 'budget', topicKey: 'budget_amount', reason: '"Reasonable" budget is subjective and needs a concrete range.' },
    { term: 'flexible', regex: /\bflexible\b/i, category: 'budget', topicKey: 'budget_flexibility', reason: '"Flexible" leaves budget or timeline boundaries undefined.' },
    { term: 'quickly', regex: /\bquickly\b/i, category: 'deadline', topicKey: 'delivery_deadline', reason: '"Quickly" could mean 3 days to a client or 3 weeks to a developer.' },
    { term: 'asap', regex: /\basap\b/i, category: 'deadline', topicKey: 'delivery_deadline', reason: '"ASAP" is not a calendar date or sprint commitment.' },
    { term: 'soon', regex: /\bsoon\b/i, category: 'deadline', topicKey: 'delivery_deadline', reason: '"Soon" does not establish a firm launch date or milestone.' },
    { term: 'urgent', regex: /\burgent(ly)?\b/i, category: 'deadline', topicKey: 'delivery_deadline', reason: '"Urgent" signals priority but lacks a target delivery date.' },
    { term: 'fast', regex: /\bfast\b/i, category: 'deadline', topicKey: 'delivery_deadline', reason: '"Fast" is ambiguous (could refer to delivery speed or site performance).' },
    { term: 'basic', regex: /\bbasic\b/i, category: 'features', topicKey: 'feature_scope', reason: '"Basic" does not list which exact features are included or excluded.' },
    { term: 'something like', regex: /\bsomething like\b/i, category: 'project_type', topicKey: 'project_reference', reason: '"Something like" indicates an approximate reference rather than defined requirements.' },
    { term: 'etc', regex: /\betc\.?\b/i, category: 'features', topicKey: 'open_ended_scope', reason: '"etc." leaves scope open-ended and risks unpriced feature creep.' }
  ];

  /**
   * Extraction rules for concrete requirements.
   * Each rule matches a specific topicKey within a category.
   */
  const REQUIREMENT_RULES = [
    // Project Type & Objective
    {
      topicKey: 'project_type_ecommerce',
      category: 'project_type',
      label: 'E-commerce website',
      regex: /\b(e[- ]?commerce|online store|online shop|webshop|web store)\b/i,
      deliverable: 'E-commerce storefront architecture'
    },
    {
      topicKey: 'project_type_portfolio',
      category: 'project_type',
      label: 'Portfolio website',
      regex: /\bportfolio\s*(website|site|page)?\b/i,
      deliverable: 'Portfolio website layout and project showcase'
    },
    {
      topicKey: 'project_type_landing',
      category: 'project_type',
      label: 'Landing page',
      regex: /\blanding\s*page\b/i,
      deliverable: 'Conversion-focused landing page'
    },
    {
      topicKey: 'project_type_saas',
      category: 'project_type',
      label: 'Web application / SaaS platform',
      regex: /\b(web\s*app(lication)?|saas|software platform|portal|web\s*platform)\b/i,
      deliverable: 'Interactive web application'
    },
    {
      topicKey: 'project_type_business',
      category: 'project_type',
      label: 'Business / company website',
      regex: /\b(business|company|corporate|agency|clothing business|restaurant|clinic|salon|studio)\s*(website|site|web\s*presence)?\b/i,
      deliverable: 'Business website'
    },
    {
      topicKey: 'project_type_website_generic',
      category: 'project_type',
      label: 'Website build',
      regex: /\b(website|web\s*site|site)\b/i,
      isGenericIfAlone: true,
      unclearReason: '"Website" is stated without specifying whether it is a brochure site, portfolio, web app, or e-commerce store.'
    },

    // Pages & Deliverables
    {
      topicKey: 'page_count',
      category: 'pages',
      labelFromMatch: function (m) {
        return m[0].trim() + ' structure';
      },
      regex: /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s*[- ]?pages?\b/i,
      deliverableFromMatch: function (m) {
        return m[0].trim() + ' layout and navigation';
      }
    },
    {
      topicKey: 'named_pages',
      category: 'pages',
      labelFromMatch: function (m) {
        return 'Named page: ' + m[0].trim();
      },
      regex: /\b(home\s*page|about\s*(us)?\s*page|contact\s*(us)?\s*page|pricing\s*page|services\s*page|faq\s*page|product\s*catalogue|product\s*catalog|checkout\s*page|gallery\s*page)\b/i,
      deliverableFromMatch: function (m) {
        return m[0].trim();
      }
    },

    // Features & Functionality
    {
      topicKey: 'feature_contact_form',
      category: 'features',
      label: 'Contact form',
      regex: /\b(contact\s*form|inquiry\s*form|enquiry\s*form|lead\s*form)\b/i,
      deliverable: 'Contact form with validation and submission handling'
    },
    {
      topicKey: 'feature_payments',
      category: 'features',
      label: 'Online payments / checkout',
      excludedLabel: 'Online payments excluded',
      regex: /\b(online\s*payments?|payment\s*gateway|stripe|paypal|razorpay|checkout|credit\s*card\s*payments?|accept\s*payments?)\b/i,
      deliverable: 'Payment gateway integration and checkout flow'
    },
    {
      topicKey: 'feature_cart',
      category: 'features',
      label: 'Shopping cart',
      excludedLabel: 'Shopping cart excluded',
      regex: /\b(shopping\s*cart|cart\s*functionality|add\s*to\s*cart|bag)\b/i,
      deliverable: 'Shopping cart state and item management'
    },
    {
      topicKey: 'feature_blog',
      category: 'features',
      label: 'Blog / articles section',
      excludedLabel: 'Blog excluded',
      regex: /\b(blog|articles?\s*section|news\s*section)\b/i,
      deliverable: 'Blog listing and article detail pages'
    },
    {
      topicKey: 'feature_auth',
      category: 'features',
      label: 'User authentication / accounts',
      excludedLabel: 'User accounts excluded',
      regex: /\b(user\s*accounts?|login|user\s+sign\s*up|authentication|auth|member\s*portal|user\s*profiles?)\b/i,
      deliverable: 'User registration, login, and session handling'
    },
    {
      topicKey: 'feature_booking',
      category: 'features',
      label: 'Booking / appointment scheduling',
      excludedLabel: 'Booking system excluded',
      regex: /\b(booking|appointment|scheduling|calendar\s*integration|reservations?)\b/i,
      deliverable: 'Booking and appointment scheduling flow'
    },
    {
      topicKey: 'feature_search_filter',
      category: 'features',
      label: 'Search and filtering',
      excludedLabel: 'Search/filtering excluded',
      regex: /\b(search(\s*bar)?|filter(ing|s)?|sorting)\b/i,
      deliverable: 'Search and category filtering'
    },
    {
      topicKey: 'feature_cms',
      category: 'features',
      label: 'Content management (CMS / Admin panel)',
      excludedLabel: 'CMS / Admin panel excluded',
      regex: /\b(cms|admin\s*panel|admin\s*dashboard|manage\s*content|edit\s*products?\s*myself)\b/i,
      deliverable: 'Admin / CMS content management interface'
    },
    {
      topicKey: 'feature_newsletter',
      category: 'features',
      label: 'Newsletter signup',
      excludedLabel: 'Newsletter signup excluded',
      regex: /\b(newsletter|email\s*subscription|mailing\s*list|mailchimp)\b/i,
      deliverable: 'Newsletter subscription form'
    },
    {
      topicKey: 'feature_analytics',
      category: 'features',
      label: 'Analytics tracking',
      excludedLabel: 'Analytics tracking excluded',
      regex: /\b(analytics|google\s*analytics|ga4|tracking)\b/i,
      deliverable: 'Analytics integration'
    },

    // Design Preferences
    {
      topicKey: 'design_responsive',
      category: 'design',
      label: 'Responsive / mobile-friendly layout',
      regex: /\b(responsive|mobile[- ]friendly|mobile\s*and\s*desktop|works\s*on\s*mobile)\b/i,
      deliverable: 'Responsive desktop, tablet, and mobile layouts'
    },
    {
      topicKey: 'design_dark_mode',
      category: 'design',
      label: 'Dark mode / theme support',
      excludedLabel: 'Dark mode excluded',
      regex: /\b(dark\s*mode|light\s*and\s*dark|theme\s*toggle)\b/i,
      deliverable: 'Light and dark theme styling'
    },
    {
      topicKey: 'design_brand_assets',
      category: 'design',
      label: 'Existing brand assets / colours',
      regex: /\b(brand\s*colou?rs|logo\s*provided|have\s*a\s*logo|figma|style\s*guide|brand\s*guidelines)\b/i
    },

    // Budget
    {
      topicKey: 'budget_amount',
      category: 'budget',
      labelFromMatch: function (m) {
        return 'Budget: ' + m[0].trim();
      },
      regex: /(?:[$£€₹]\s?\d[\d,]*(?:\.\d{1,2})?(?:\s?[kK])?(?:\s*[-–to]+\s*[$£€₹]?\s?\d[\d,]*(?:\s?[kK])?)?|\b(?:budget(?:\s*is|\s*of|\s*around|\s*max)?\s*(?:is|of|around)?\s*[$£€₹]?\s?\d[\d,]*(?:\s?[kK])?(?:\s?(?:USD|EUR|GBP|INR))?)\b|\b\d[\d,]*\s*(?:USD|EUR|GBP|INR|dollars|pounds|euros)\b)/i
    },

    // Deadline
    {
      topicKey: 'delivery_deadline',
      category: 'deadline',
      labelFromMatch: function (m) {
        return 'Timeline: ' + m[0].trim();
      },
      regex: /\b(?:within\s+\d+\s+(?:days?|weeks?|months?)|in\s+\d+\s+(?:days?|weeks?|months?)|by\s+(?:january|february|march|april|may|june|july|august|september|october|november|december|monday|tuesday|wednesday|thursday|friday|saturday|sunday|end\s+of\s+(?:week|month|the\s+month)|next\s+(?:week|month)|q[1-4])\b(?:\s+\d{1,2}(?:st|nd|rd|th)?)?(?:,?\s+\d{4})?|\d+\s+(?:days?|weeks?|months?)\s+(?:deadline|turnaround|timeline))\b/i
    },

    // Content Responsibilities
    {
      topicKey: 'content_client_provides',
      category: 'content',
      label: 'Client will provide content / copy / images',
      regex: /\b(i('ll|\s*will)\s*(provide|send|supply)\s*(the\s*)?(text|copy|content|images|photos|pictures)|we\s*have\s*(all\s*)?(the\s*)?(text|copy|content|images|photos))\b/i
    },
    {
      topicKey: 'content_dev_writes',
      category: 'content',
      label: 'Developer / team to source or write content',
      regex: /\b(write\s*(the\s*)?(copy|content|text)|source\s*(stock\s*)?(images|photos)|stock\s*photos)\b/i
    },

    // Hosting & Domain
    {
      topicKey: 'hosting_platform',
      category: 'hosting',
      labelFromMatch: function (m) {
        return 'Hosting / platform: ' + m[0].trim();
      },
      regex: /\b(github\s*pages|vercel|netlify|aws|cloudflare|godaddy|namecheap|hostinger|bluehost|domain\s*already\s*purchased|have\s*a\s*domain|need\s*hosting|deploy\s*to\s*[a-z0-9.-]+)\b/i,
      deliverable: 'Hosting & domain deployment setup'
    },

    // Technical Constraints
    {
      topicKey: 'tech_stack',
      category: 'technical',
      labelFromMatch: function (m) {
        return 'Tech / platform: ' + m[0].trim();
      },
      regex: /\b(html\s*\/?\s*css|vanilla\s*js|react|next\.?js|wordpress|shopify|webflow|no\s*backend|static\s*site|seo\s*friendly|wcag|accessibility)\b/i
    },

    // Acceptance Criteria
    {
      topicKey: 'acceptance_revisions',
      category: 'acceptance',
      labelFromMatch: function (m) {
        return 'Revisions / acceptance: ' + m[0].trim();
      },
      regex: /\b(\d+\s*rounds?\s*of\s*revisions?|unlimited\s*revisions?|cross[- ]browser\s*tested|lighthouse\s*score|sign[- ]off|handover\s*documentation)\b/i
    }
  ];

  const EXAMPLE_REQUESTS = [
    {
      id: 'clothing_vague',
      title: 'Vague Clothing Business',
      text: 'Hi! Build a modern website for my clothing business. It should look professional and user-friendly, and we need it quickly. Maybe add a blog if the budget allows.'
    },
    {
      id: 'portfolio_clear',
      title: 'Portfolio (Clear Scope)',
      text: 'Create a five-page portfolio website with a contact form within 10 days. I will provide all project photos and written bio text. Budget is $1,200 and it should be responsive on mobile.'
    },
    {
      id: 'ecommerce_negation',
      title: 'E-commerce (No Payments)',
      text: 'I need an e-commerce website to showcase 40 handmade ceramic products with search and filtering, but no online payments. Customers should use an inquiry form instead. Looking for something affordable.'
    },
    {
      id: 'multiline_saas',
      title: 'Multiline SaaS / Portal',
      text: 'We are launching a local fitness studio and need a web platform.\n\nMust-haves:\n- Home page, Pricing page, and Contact page\n- Booking system for classes\n- User accounts for members\n\nNice to have: maybe add a blog and newsletter signup.\nNo dark mode needed. Budget around $3,500, ideally launch within 4 weeks on Vercel.'
    }
  ];

  const SAMPLE_REPLIES = [
    {
      id: 'reply_clarifies',
      title: 'Client Clarifies Scope & Budget',
      text: 'Thanks for the questions! We want a 5-page business website (Home, About, Collection, FAQ, Contact) rather than full e-commerce, so no online payments needed. Our budget is $1,800 and we need it by May 30. We will provide all product photos and text, and we already have a domain on Namecheap.'
    },
    {
      id: 'reply_conflict',
      title: 'Client Changes Mind (Conflict)',
      text: 'Actually, we changed our mind — we do need Stripe online payments and a shopping cart now. Also, we need it in 5 days instead of 10 days, and the budget is $900.'
    }
  ];

  return {
    CATEGORIES: CATEGORIES,
    NEGATION_REGEX: NEGATION_REGEX,
    UNCERTAINTY_REGEX: UNCERTAINTY_REGEX,
    VAGUE_TERMS: VAGUE_TERMS,
    REQUIREMENT_RULES: REQUIREMENT_RULES,
    EXAMPLE_REQUESTS: EXAMPLE_REQUESTS,
    SAMPLE_REPLIES: SAMPLE_REPLIES
  };
});
