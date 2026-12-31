# BriefReady — See the Gap Before You Build It

BriefReady is a client-side web application that converts vague client project requests into clear, structured, and editable project briefs. It helps freelancers, student developers, and small teams identify confirmed scope, ambiguous phrasing, and missing decisions **before** development begins.

---

## Core Features

1. **Project Request Input & Source Highlighting**
   - Paste multiline client emails, chat messages, or briefs, or load built-in examples.
   - Clicking any **Confirmed** or **Unclear** requirement highlights its exact supporting quote in the original message using stored character offsets (`start`, `end`).
   - Enforces: **No quote, no Confirmed.**

2. **Rule-Based Requirement Analysis**
   - Classifies requirements across 10 domains (Project Type, Pages & Deliverables, Features, Design, Budget, Deadline, Content Responsibilities, Hosting & Domain, Technical Constraints, Acceptance Criteria) into:
     - **Confirmed (Green):** Explicitly stated with an exact supporting quote.
     - **Unclear (Amber):** Vague terms (`modern`, `simple`, `affordable`, `quickly`, `ASAP`, `professional`, `user-friendly`, etc.) or conditional/uncertain phrasing (`maybe`, `if the budget allows`).
     - **Missing (Red):** Essential project decisions not provided.
   - Respects negation (e.g., `"no online payments"` is recorded as an explicit exclusion and never added as a payment deliverable).

3. **Two-Builders View**
   - Generates contrasting **Builder A** vs **Builder B** interpretations for high-impact ambiguities (e.g., Brochure vs. E-Commerce, Rapid Template vs. Custom Build, Static Blog vs. CMS).
   - Shows ambiguity explanation, effort difference, and High/Medium/Low impact.
   - Selecting Builder A, Builder B, or **Something Else** creates a **proposed decision** for human review — never silently confirmed.

4. **Editable Project Brief & Deliverables Checklist**
   - 11-section structured brief using only confirmed requirements and explicitly accepted decisions. Unresolved fields are marked `"To be confirmed."`.
   - Interactive Deliverables Checklist with add, edit, remove, check-off, and copy controls, keeping confirmed deliverables separate from proposed/unresolved items.

5. **Prioritised Client Questions**
   - Generates non-duplicate clarification questions ranked by High / Medium / Low impact on scope, effort, and timeline, with individual and bulk copy.

6. **Client Reply Analyser**
   - Compares a client's follow-up reply against the current brief to surface newly confirmed items, resolved ambiguities, conflicting requirements, and remaining missing details.
   - Requires explicit **Accept / Reject** review before updating the brief.

---

## Project Structure

```
briefready/
├── index.html               # Application shell & semantic views
├── css/
│   └── styles.css           # Light/dark theme, responsive layout, Linear/Notion-inspired UI
├── js/
│   ├── rules.js             # Keyword dictionaries, regexes, vague terms, examples
│   ├── analyzer.js          # Sentence/clause splitter, rule-based extractor, reply diff engine
│   ├── interpretations.js   # Two-Builders View comparison generator
│   ├── questions.js         # Prioritised, deduplicated question generator
│   ├── brief.js             # 11-section brief & deliverables checklist builder
│   └── app.js               # State management, safe DOM rendering, source highlighting
├── tests/
│   └── test-cases.js        # Automated Node.js test suite
└── README.md
```

---

## Setup & Running Locally

No build step, backend, or package installation is required.

1. **Open directly in a browser:**
   Open `index.html` in any modern browser.
2. **Or serve locally:**
   ```bash
   python3 -m http.server 8080
   ```
   Then visit `http://localhost:8080`.

### Running Automated Tests

Requires Node.js (v14+):

```bash
node tests/test-cases.js
```

---

## Deploying to GitHub Pages

1. Push this repository to GitHub.
2. Go to **Settings → Pages**.
3. Under **Build and deployment**, select **Deploy from a branch**, choose `main` and `/ (root)`, and click **Save**.
4. Your site will be live at `https://<username>.github.io/<repo-name>/`.

---

## Privacy, Security & Limitations

- **100% Local Processing:** All text analysis runs in your browser; nothing is transmitted to external servers.
- **XSS-Safe Rendering:** Pasted client text is rendered strictly via `textContent` and `createTextNode` — HTML/script tags are never parsed or executed.
- **Rule-Based Limitations:** Because the engine uses deterministic keywords, regular expressions, and clause-level heuristics rather than an LLM, highly idiomatic phrasing, implicit domain jargon, or complex multi-sentence sarcasm may be missed or marked Unclear. Human review is always required before sending questions or finalising a brief.

---

## External Libraries & Acknowledgements

- **Typography:** Google Fonts (`Inter`) loaded via `<link>` in `index.html` with system font fallbacks (`-apple-system`, `BlinkMacSystemFont`, `Segoe UI`, `Roboto`).
- **No external JS frameworks or runtime dependencies:** Built with vanilla HTML5, CSS3, and ES5/ES6 JavaScript.
- **AI Assistance:** Architecture, rule patterns, UI implementation, and test cases were developed with AI coding assistance and verified via automated tests.
