/**
 * ESM bridge for the existing BriefReady pure-JS rule engine.
 * Keeps `node tests/test-cases.js` and Vite frontend using the exact same logic.
 */
import '../../js/rules.js';
import '../../js/analyzer.js';
import '../../js/interpretations.js';
import '../../js/questions.js';
import '../../js/brief.js';

export const BR = window.BriefReady;
export default BR;
