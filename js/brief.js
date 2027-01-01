/**
 * BriefReady — Editable Project Brief & Deliverables Checklist Generator
 * Uses ONLY confirmed requirements and explicitly accepted decisions.
 * Marks unresolved fields as "To be confirmed."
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

  const TBC = 'To be confirmed.';

  function generateBrief(analysis, acceptedDecisions) {
    if (!analysis || analysis.isEmpty) {
      return null;
    }

    const confirmed = analysis.confirmed || [];
    const unclear = analysis.unclear || [];
    const missing = analysis.missing || [];
    const decisions = acceptedDecisions || [];

    const byCategory = function (cat) {
      return confirmed.filter(function (c) { return c.category === cat && !c.isExclusion; });
    };
    const exclusions = confirmed.filter(function (c) { return c.isExclusion; });

    const projectTypes = byCategory('project_type');
    const pages = byCategory('pages');
    const features = byCategory('features');
    const design = byCategory('design');
    const budgets = byCategory('budget');
    const deadlines = byCategory('deadline');
    const content = byCategory('content');
    const hosting = byCategory('hosting');
    const technical = byCategory('technical');
    const acceptance = byCategory('acceptance');

    const overviewParts = [];
    if (projectTypes.length) {
      overviewParts.push('Project Type: ' + projectTypes.map(function (p) { return p.label; }).join(', ') + '.');
    } else {
      overviewParts.push('Project Type: ' + TBC);
    }
    if (decisions.length) {
      overviewParts.push('Accepted Clarifications: ' + decisions.map(function (d) { return d.summary; }).join(' | '));
    }

    const objectivesText = projectTypes.length
      ? 'Deliver a ' + projectTypes.map(function (p) { return p.label.toLowerCase(); }).join(' / ') +
        (pages.length ? ' (' + pages.map(function (p) { return p.label; }).join(', ') + ')' : '') +
        ' aligned strictly with confirmed scope.'
      : TBC;

    const confirmedLines = confirmed.length
      ? confirmed.map(function (c) { return '- ' + c.label + ' (Source: "' + c.quote + '")'; }).join('\n')
      : TBC;

    const featureLines = [];
    features.forEach(function (f) { featureLines.push('- ' + f.label); });
    exclusions.forEach(function (e) { featureLines.push('- [Excluded] ' + e.label); });
    const featuresText = featureLines.length ? featureLines.join('\n') : TBC;

    const deliverablesList = buildDeliverablesList(analysis, decisions);
    const deliverablesText = deliverablesList.confirmed.length
      ? deliverablesList.confirmed.map(function (d) { return '- ' + d.text; }).join('\n')
      : TBC;

    const designText = design.length
      ? design.map(function (d) { return '- ' + d.label; }).join('\n')
      : TBC;

    const budgetLine = budgets.length ? budgets.map(function (b) { return b.label; }).join(', ') : 'Budget: ' + TBC;
    const deadlineLine = deadlines.length ? deadlines.map(function (d) { return d.label; }).join(', ') : 'Timeline: ' + TBC;
    const budgetTimelineText = budgetLine + '\n' + deadlineLine;

    const clientResp = content.filter(function (c) { return c.topicKey === 'content_client_provides'; });
    const clientRespText = clientResp.length
      ? clientResp.map(function (c) { return '- ' + c.label; }).join('\n')
      : TBC;

    const devRespLines = [];
    if (technical.length) {
      technical.forEach(function (t) { devRespLines.push('- ' + t.label); });
    }
    if (hosting.length) {
      hosting.forEach(function (h) { devRespLines.push('- ' + h.label); });
    }
    const devRespText = devRespLines.length ? devRespLines.join('\n') : TBC;

    const outstandingLines = [];
    unclear.forEach(function (u) {
      outstandingLines.push('- [Unclear] ' + u.label + ' ("' + u.quote + '")');
    });
    missing.forEach(function (m) {
      outstandingLines.push('- [Missing] ' + m.label);
    });
    const outstandingText = outstandingLines.length ? outstandingLines.join('\n') : 'None — all key decisions confirmed.';

    const acceptanceText = acceptance.length
      ? acceptance.map(function (a) { return '- ' + a.label; }).join('\n')
      : TBC;

    return [
      { id: 'overview', title: 'Project Overview', content: overviewParts.join('\n') },
      { id: 'objectives', title: 'Project Objectives', content: objectivesText },
      { id: 'confirmed_reqs', title: 'Confirmed Requirements', content: confirmedLines },
      { id: 'features', title: 'Features and Functionality', content: featuresText },
      { id: 'deliverables', title: 'Deliverables', content: deliverablesText },
      { id: 'design', title: 'Design Requirements', content: designText },
      { id: 'budget_timeline', title: 'Budget and Timeline', content: budgetTimelineText },
      { id: 'client_resp', title: 'Client Responsibilities', content: clientRespText },
      { id: 'dev_resp', title: 'Developer Responsibilities', content: devRespText },
      { id: 'outstanding', title: 'Outstanding Decisions', content: outstandingText },
      { id: 'acceptance', title: 'Acceptance Criteria', content: acceptanceText }
    ];
  }

  function buildDeliverablesList(analysis, acceptedDecisions) {
    const confirmedItems = [];
    const proposedItems = [];
    const seen = new Set();
    let idx = 0;

    if (analysis && !analysis.isEmpty) {
      (analysis.confirmed || []).forEach(function (c) {
        if (!c.isExclusion && c.deliverable && !seen.has(c.deliverable)) {
          seen.add(c.deliverable);
          idx += 1;
          confirmedItems.push({
            id: 'del_conf_' + idx,
            text: c.deliverable,
            checked: false,
            source: c.quote
          });
        }
      });

      (acceptedDecisions || []).forEach(function (d) {
        if (d.deliverables && d.deliverables.length) {
          d.deliverables.forEach(function (del) {
            if (!seen.has(del)) {
              seen.add(del);
              idx += 1;
              confirmedItems.push({
                id: 'del_dec_' + idx,
                text: del,
                checked: false,
                source: 'Accepted decision'
              });
            }
          });
        }
      });

      (analysis.unclear || []).forEach(function (u) {
        if (u.topicKey && u.topicKey.indexOf('feature_') === 0) {
          idx += 1;
          proposedItems.push({
            id: 'del_prop_' + idx,
            text: u.label + ' — needs confirmation',
            source: u.quote
          });
        }
      });
    }

    return {
      confirmed: confirmedItems,
      proposed: proposedItems
    };
  }

  function formatBriefAsText(sections) {
    if (!sections || !sections.length) return '';
    return sections.map(function (s) {
      return '## ' + s.title + '\n' + s.content;
    }).join('\n\n');
  }

  function formatChecklistAsText(confirmedItems, proposedItems) {
    const lines = ['CONFIRMED DELIVERABLES:'];
    if (confirmedItems && confirmedItems.length) {
      confirmedItems.forEach(function (item) {
        lines.push((item.checked ? '[x] ' : '[ ] ') + item.text);
      });
    } else {
      lines.push('- To be confirmed.');
    }

    if (proposedItems && proposedItems.length) {
      lines.push('', 'PROPOSED / UNRESOLVED ITEMS (NOT CONFIRMED):');
      proposedItems.forEach(function (item) {
        lines.push('- [?] ' + item.text);
      });
    }
    return lines.join('\n');
  }

  return {
    TBC: TBC,
    generateBrief: generateBrief,
    buildDeliverablesList: buildDeliverablesList,
    formatBriefAsText: formatBriefAsText,
    formatChecklistAsText: formatChecklistAsText
  };
});
