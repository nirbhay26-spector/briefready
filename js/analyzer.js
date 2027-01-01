/**
 * BriefReady — Rule-Based Requirement & Reply Analyzer
 * Extracts Confirmed, Unclear, and Missing requirements with exact source offsets.
 * Enforces: "No quote, no Confirmed."
 */
(function (root, factory) {
  // Bundlers define `module` in the browser too, so rule out a browser first.
  if (typeof window === 'undefined' && typeof module === 'object' && module.exports) {
    const rules = require('./rules.js');
    module.exports = factory(rules);
  } else {
    root.BriefReady = root.BriefReady || {};
    Object.assign(root.BriefReady, factory(root.BriefReady));
  }
})(typeof self !== 'undefined' ? self : this, function (BR) {
  'use strict';

  /**
   * Split text into sentences with exact [start, end] offsets.
   */
  function splitSentencesWithOffsets(text) {
    const segments = [];
    const regex = /[^\n.!?]+(?:[.!?]+|\n|$)/g;
    let match;
    while ((match = regex.exec(text)) !== null) {
      const raw = match[0];
      const leadingWs = raw.match(/^\s*/)[0].length;
      const trailingWs = raw.match(/\s*$/)[0].length;
      const start = match.index + leadingWs;
      const end = match.index + raw.length - trailingWs;
      if (start < end) {
        segments.push({
          text: text.slice(start, end),
          start: start,
          end: end
        });
      }
    }
    return segments;
  }

  /**
   * Split a sentence into clauses on conjunctions/delimiters while preserving exact offsets.
   */
  function splitClausesWithOffsets(sentence, fullText) {
    const clauses = [];
    const delimiterRegex = /(?:,\s*(?:but|however|although|yet|and)\s+|;\s*|\bbut\b\s+)/gi;
    let lastIdx = 0;
    let match;
    while ((match = delimiterRegex.exec(sentence.text)) !== null) {
      const segEnd = sentence.start + match.index;
      if (segEnd > sentence.start + lastIdx) {
        clauses.push(trimSpan(fullText, sentence.start + lastIdx, segEnd));
      }
      lastIdx = match.index + match[0].length;
    }
    if (sentence.start + lastIdx < sentence.end) {
      clauses.push(trimSpan(fullText, sentence.start + lastIdx, sentence.end));
    }
    return clauses.filter(function (c) { return c.start < c.end; });
  }

  function trimSpan(fullText, start, end) {
    while (start < end && /\s/.test(fullText[start])) start++;
    while (end > start && /\s/.test(fullText[end - 1])) end--;
    return { text: fullText.slice(start, end), start: start, end: end };
  }

  /**
   * Check whether negation applies to a match inside a clause.
   */
  function isNegatedInClause(clauseText, matchIndex) {
    const before = clauseText.slice(0, matchIndex);
    if (BR.NEGATION_REGEX.test(before)) {
      return true;
    }
    // Also catch trailing negation like "dark mode is not needed"
    const after = clauseText.slice(matchIndex);
    if (/^\S+(?:\s+\S+){0,3}\s+(?:is\s+)?(?:not\s+needed|not\s+required|excluded|unnecessary)\b/i.test(after)) {
      return true;
    }
    return false;
  }

  /**
   * Check whether uncertainty applies to a clause or its immediate context.
   */
  function isUncertainInClause(clauseText) {
    return BR.UNCERTAINTY_REGEX.test(clauseText);
  }

  let uidCounter = 0;
  function nextId(prefix) {
    uidCounter += 1;
    return (prefix || 'req') + '_' + uidCounter;
  }

  /**
   * Main analysis function for a client project request.
   * @param {string} rawText
   * @returns {object} structured analysis result
   */
  function analyzeRequest(rawText) {
    const text = typeof rawText === 'string' ? rawText : '';
    if (!text.trim()) {
      return {
        isEmpty: true,
        rawText: text,
        confirmed: [],
        unclear: [],
        missing: [],
        counts: { confirmed: 0, unclear: 0, missing: 0 },
        clauses: []
      };
    }

    const sentences = splitSentencesWithOffsets(text);
    const allClauses = [];
    sentences.forEach(function (s) {
      const cls = splitClausesWithOffsets(s, text);
      cls.forEach(function (c) { allClauses.push(c); });
    });

    const confirmed = [];
    const unclear = [];
    const seenConfirmedKeys = new Set();
    const seenUnclearKeys = new Set();
    let hasSpecificProjectType = false;

    allClauses.forEach(function (clause) {
      const uncertain = isUncertainInClause(clause.text);

      // 1. Check concrete requirement rules
      BR.REQUIREMENT_RULES.forEach(function (rule) {
        const match = rule.regex.exec(clause.text);
        if (!match) return;

        const matchStart = clause.start + match.index;
        const matchEnd = matchStart + match[0].length;
        // Use the full clause as supporting quote if negated/uncertain, or exact clause/phrase
        const quoteStart = clause.start;
        const quoteEnd = clause.end;
        const quote = text.slice(quoteStart, quoteEnd);

        // Enforce No quote, no Confirmed
        if (!quote || quoteStart >= quoteEnd) return;

        const negated = isNegatedInClause(clause.text, match.index);

        if (rule.isGenericIfAlone) {
          // Defer generic "website" until we know if a specific type was found
          if (!hasSpecificProjectType && !seenUnclearKeys.has(rule.topicKey)) {
            seenUnclearKeys.add(rule.topicKey);
            unclear.push({
              id: nextId('unc'),
              status: 'unclear',
              category: rule.category,
              topicKey: rule.topicKey,
              label: rule.label + ' (type unspecified)',
              reason: rule.unclearReason,
              quote: text.slice(matchStart, matchEnd),
              start: matchStart,
              end: matchEnd,
              isGenericFallback: true
            });
          }
          return;
        }

        if (rule.category === 'project_type' && !negated && !uncertain) {
          hasSpecificProjectType = true;
        }

        if (uncertain && !negated) {
          const uKey = rule.topicKey + '::uncertain';
          if (!seenUnclearKeys.has(uKey)) {
            seenUnclearKeys.add(uKey);
            const baseLabel = rule.labelFromMatch ? rule.labelFromMatch(match) : rule.label;
            unclear.push({
              id: nextId('unc'),
              status: 'unclear',
              category: rule.category,
              topicKey: rule.topicKey,
              label: baseLabel + ' (uncertain / conditional)',
              reason: 'Client used tentative or conditional phrasing ("' + quote + '"). Confirm before committing to scope.',
              quote: quote,
              start: quoteStart,
              end: quoteEnd
            });
          }
          return;
        }

        if (negated) {
          const exKey = rule.topicKey + '::excluded';
          if (!seenConfirmedKeys.has(exKey)) {
            seenConfirmedKeys.add(exKey);
            const exLabel = rule.excludedLabel || ('Excluded: ' + (rule.labelFromMatch ? rule.labelFromMatch(match) : rule.label));
            confirmed.push({
              id: nextId('conf'),
              status: 'confirmed',
              category: rule.category,
              topicKey: rule.topicKey,
              label: exLabel,
              isExclusion: true,
              deliverable: null,
              quote: quote,
              start: quoteStart,
              end: quoteEnd
            });
          }
          return;
        }

        // Confirmed positive requirement
        const label = rule.labelFromMatch ? rule.labelFromMatch(match) : rule.label;
        const cKey = rule.topicKey + '::' + label.toLowerCase();
        if (!seenConfirmedKeys.has(cKey)) {
          seenConfirmedKeys.add(cKey);
          const deliverable = rule.deliverableFromMatch
            ? rule.deliverableFromMatch(match)
            : (rule.deliverable || null);
          confirmed.push({
            id: nextId('conf'),
            status: 'confirmed',
            category: rule.category,
            topicKey: rule.topicKey,
            label: label,
            isExclusion: false,
            deliverable: deliverable,
            quote: quote,
            start: quoteStart,
            end: quoteEnd
          });
        }
      });

      // 2. Check vague terms in clause
      BR.VAGUE_TERMS.forEach(function (vague) {
        const vMatch = vague.regex.exec(clause.text);
        if (!vMatch) return;
        const vStart = clause.start + vMatch.index;
        const vEnd = vStart + vMatch[0].length;
        const vKey = 'vague_' + vague.term + '::' + vague.topicKey;
        if (!seenUnclearKeys.has(vKey)) {
          seenUnclearKeys.add(vKey);
          unclear.push({
            id: nextId('unc'),
            status: 'unclear',
            category: vague.category,
            topicKey: vague.topicKey,
            vagueTerm: vague.term,
            label: 'Vague term: "' + vMatch[0] + '"',
            reason: vague.reason,
            quote: text.slice(vStart, vEnd),
            start: vStart,
            end: vEnd
          });
        }
      });
    });

    // Remove generic website fallback if a specific project type was confirmed
    const filteredUnclear = hasSpecificProjectType
      ? unclear.filter(function (u) { return !u.isGenericFallback; })
      : unclear;

    // 3. Determine Missing Requirements
    const missing = computeMissingRequirements(confirmed, filteredUnclear);

    return {
      isEmpty: false,
      rawText: text,
      confirmed: confirmed,
      unclear: filteredUnclear,
      missing: missing,
      counts: {
        confirmed: confirmed.length,
        unclear: filteredUnclear.length,
        missing: missing.length
      },
      clauses: allClauses
    };
  }

  function computeMissingRequirements(confirmed, unclear) {
    const missing = [];
    const hasConfirmedCat = function (cat) {
      return confirmed.some(function (c) { return c.category === cat && !c.isExclusion; });
    };
    const hasAnyCat = function (cat) {
      return confirmed.some(function (c) { return c.category === cat; }) ||
             unclear.some(function (u) { return u.category === cat; });
    };

    if (!hasAnyCat('project_type')) {
      missing.push({
        id: nextId('miss'),
        status: 'missing',
        category: 'project_type',
        topicKey: 'project_type_missing',
        label: 'Project type and primary objective not specified',
        reason: 'No clear project type (e.g., brochure site, portfolio, e-commerce, web app) was stated.'
      });
    }

    if (!hasConfirmedCat('pages')) {
      missing.push({
        id: nextId('miss'),
        status: 'missing',
        category: 'pages',
        topicKey: 'pages_missing',
        label: 'Exact pages and structure not specified',
        reason: 'Page count and required page names (e.g., Home, About, Contact) are missing.'
      });
    }

    if (!hasAnyCat('budget')) {
      missing.push({
        id: nextId('miss'),
        status: 'missing',
        category: 'budget',
        topicKey: 'budget_missing',
        label: 'Project budget not specified',
        reason: 'No budget range or spending limit was provided.'
      });
    }

    if (!hasAnyCat('deadline')) {
      missing.push({
        id: nextId('miss'),
        status: 'missing',
        category: 'deadline',
        topicKey: 'deadline_missing',
        label: 'Delivery deadline not specified',
        reason: 'No target launch date or timeline duration was provided.'
      });
    }

    if (!hasAnyCat('content')) {
      missing.push({
        id: nextId('miss'),
        status: 'missing',
        category: 'content',
        topicKey: 'content_missing',
        label: 'Content & media ownership not specified',
        reason: 'It is unclear who will provide copywriting, photography, logos, or product data.'
      });
    }

    if (!hasAnyCat('hosting')) {
      missing.push({
        id: nextId('miss'),
        status: 'missing',
        category: 'hosting',
        topicKey: 'hosting_missing',
        label: 'Hosting and domain setup not specified',
        reason: 'No domain registrar, hosting platform, or deployment responsibility was mentioned.'
      });
    }

    if (!hasAnyCat('acceptance')) {
      missing.push({
        id: nextId('miss'),
        status: 'missing',
        category: 'acceptance',
        topicKey: 'acceptance_missing',
        label: 'Acceptance criteria & revision limits not defined',
        reason: 'Number of revision rounds, testing expectations, and sign-off criteria are missing.'
      });
    }

    return missing;
  }

  /**
   * Analyze a client's follow-up reply against the current analysis.
   * Never mutates originalAnalysis; returns suggested updates for human review.
   */
  function analyzeReply(originalAnalysis, replyText) {
    const replyAnalysis = analyzeRequest(replyText);
    if (replyAnalysis.isEmpty) {
      return {
        isEmpty: true,
        replyAnalysis: replyAnalysis,
        newlyConfirmed: [],
        resolvedAmbiguities: [],
        conflicts: [],
        remainingMissing: originalAnalysis.missing.slice(),
        suggestions: []
      };
    }

    const newlyConfirmed = [];
    const resolvedAmbiguities = [];
    const conflicts = [];
    const suggestions = [];

    const singleValueTopics = new Set(['budget_amount', 'delivery_deadline', 'page_count']);

    replyAnalysis.confirmed.forEach(function (newItem) {
      // Check for conflict with existing confirmed items
      const existingSameTopic = originalAnalysis.confirmed.find(function (orig) {
        return orig.topicKey === newItem.topicKey;
      });

      if (existingSameTopic) {
        const exclusionConflict = Boolean(existingSameTopic.isExclusion) !== Boolean(newItem.isExclusion);
        const valueConflict = singleValueTopics.has(newItem.topicKey) &&
          existingSameTopic.label.toLowerCase() !== newItem.label.toLowerCase();

        if (exclusionConflict || valueConflict) {
          const conflictObj = {
            id: nextId('conf_conflict'),
            existing: existingSameTopic,
            incoming: newItem,
            reason: exclusionConflict
              ? 'Contradicts previous decision ("' + existingSameTopic.label + '" vs "' + newItem.label + '").'
              : 'Changes previously stated value ("' + existingSameTopic.label + '" -> "' + newItem.label + '").'
          };
          conflicts.push(conflictObj);
          suggestions.push({
            id: nextId('sug'),
            kind: 'conflict',
            title: 'Conflict: ' + newItem.label,
            detail: conflictObj.reason + ' Source: "' + newItem.quote + '"',
            category: newItem.category,
            newItem: newItem,
            replacesItemId: existingSameTopic.id,
            status: 'pending'
          });
          return;
        }
        // Same requirement already confirmed -> skip duplicate
        return;
      }

      // Check if it resolves an existing unclear item
      const matchingUnclear = originalAnalysis.unclear.filter(function (u) {
        return u.topicKey === newItem.topicKey ||
          (u.category === newItem.category && (newItem.category === 'budget' || newItem.category === 'deadline' || newItem.category === 'project_type'));
      });

      if (matchingUnclear.length > 0) {
        matchingUnclear.forEach(function (u) {
          resolvedAmbiguities.push({ unclearItem: u, resolvedBy: newItem });
        });
        suggestions.push({
          id: nextId('sug'),
          kind: 'resolve',
          title: 'Resolve ambiguity: ' + newItem.label,
          detail: 'Clarifies "' + matchingUnclear[0].label + '" based on: "' + newItem.quote + '"',
          category: newItem.category,
          newItem: newItem,
          resolvesIds: matchingUnclear.map(function (u) { return u.id; }),
          status: 'pending'
        });
      } else {
        newlyConfirmed.push(newItem);
        suggestions.push({
          id: nextId('sug'),
          kind: 'new',
          title: 'Add confirmed: ' + newItem.label,
          detail: 'From client reply: "' + newItem.quote + '"',
          category: newItem.category,
          newItem: newItem,
          resolvesIds: [],
          status: 'pending'
        });
      }
    });

    // Determine remaining missing items after considering reply confirmations
    const replyCategories = new Set(replyAnalysis.confirmed.map(function (c) { return c.category; }));
    const remainingMissing = originalAnalysis.missing.filter(function (m) {
      return !replyCategories.has(m.category);
    });

    return {
      isEmpty: false,
      replyAnalysis: replyAnalysis,
      newlyConfirmed: newlyConfirmed,
      resolvedAmbiguities: resolvedAmbiguities,
      conflicts: conflicts,
      remainingMissing: remainingMissing,
      suggestions: suggestions
    };
  }

  return {
    analyzeRequest: analyzeRequest,
    analyzeReply: analyzeReply,
    splitSentencesWithOffsets: splitSentencesWithOffsets
  };
});
