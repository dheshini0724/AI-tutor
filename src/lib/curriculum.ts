/**
 * One Source of Truth: Tandem 12-Module / 18-Concept Curriculum,
 * Grounded Course Passages, 7 Coding Exercises & Evaluation Scenarios (T1–T8).
 */

import type { CodingExercise, ConceptDef, EvaluationScenario, ModuleDef } from '../types/contracts';

export const MODULES: ModuleDef[] = [
  { id: 'm1', code: 'M1', title: 'HTML', order: 1, summary: 'Semantic markup, landmarks, and accessible forms.' },
  { id: 'm2', code: 'M2', title: 'CSS & layout', order: 2, summary: 'Box model sizing, Flexbox alignment, and responsive grids.' },
  { id: 'm3', code: 'M3', title: 'JS core', order: 3, summary: 'Variables, functions, purity, and control flow logic.' },
  { id: 'm4', code: 'M4', title: 'The DOM', order: 4, summary: 'Querying nodes and updating content safely against XSS.' },
  { id: 'm5', code: 'M5', title: 'Events', order: 5, summary: 'Listeners, delegation, and cancelling default form reloads.' },
  { id: 'm6', code: 'M6', title: 'Forms', order: 6, summary: 'Trimming input, regex patterns, and user-friendly validation.' },
  { id: 'm7', code: 'M7', title: 'Mobile web', order: 7, summary: 'Viewport meta, breakpoints, and touch-safe sizing.' },
  { id: 'm8', code: 'M8', title: 'Browser APIs', order: 8, summary: 'Local storage, history, and media queries.' },
  { id: 'm9', code: 'M9', title: 'Async & REST', order: 9, summary: 'Promises, async/await, status checks, and JSON parsing.' },
  { id: 'm10', code: 'M10', title: 'Backend', order: 10, summary: 'Express/FastAPI routing, validation, and error envelopes.' },
  { id: 'm11', code: 'M11', title: 'SQL', order: 11, summary: 'SELECT queries, joins, aggregation, and parameterized reads.' },
  { id: 'm12', code: 'M12', title: 'Security & QA', order: 12, summary: 'Output encoding, automated tests, and PWA fundamentals.' },
];

export const CONCEPTS: ConceptDef[] = [
  {
    id: 'html_semantics',
    moduleId: 'm1',
    moduleCode: 'M1',
    title: 'Semantic HTML',
    tier: 'extended',
    prerequisites: [],
    quizCount: 0,
    summary: 'Choosing landmark elements (<header>, <main>, <nav>, <button>) so assistive technology understands structure.',
    passages: [
      {
        id: 'p-sem-1',
        conceptId: 'html_semantics',
        title: 'Landmarks & interactive elements',
        excerpt: 'Use native <button> for actions and <a> for navigation. Clicking a styled <div> hides keyboard focus and screen-reader role.',
        keyTakeaway: 'Native elements provide free accessibility and keyboard support.',
      },
    ],
  },
  {
    id: 'html_forms',
    moduleId: 'm1',
    moduleCode: 'M1',
    title: 'Accessible HTML forms',
    tier: 'core',
    prerequisites: ['html_semantics'],
    quizCount: 5,
    summary: 'Associating <label for="..."> with inputs, matching input types, and providing clear submit buttons.',
    passages: [
      {
        id: 'p-htmlf-1',
        conceptId: 'html_forms',
        title: 'Explicit label pairing',
        excerpt: 'Every form control needs a <label> whose "for" attribute matches the input "id". Placeholders disappear as soon as a user types and never replace labels.',
        keyTakeaway: 'Pair <label for="x"> with <input id="x"> for click-focus and screen readers.',
      },
      {
        id: 'p-htmlf-2',
        conceptId: 'html_forms',
        title: 'Native input semantics',
        excerpt: 'Use type="email" for email fields and type="submit" for the form action button so browsers expose the right keyboard and constraint validation.',
        keyTakeaway: 'Pick the most specific input type before adding JavaScript.',
      },
    ],
  },
  {
    id: 'css_box_model',
    moduleId: 'm2',
    moduleCode: 'M2',
    title: 'CSS box model',
    tier: 'extended',
    prerequisites: ['html_semantics'],
    quizCount: 0,
    summary: 'Content, padding, border, margin, and why box-sizing: border-box prevents unexpected overflow.',
    passages: [
      {
        id: 'p-box-1',
        conceptId: 'css_box_model',
        title: 'Border-box sizing',
        excerpt: 'With default content-box, padding and border add onto declared width. Setting box-sizing: border-box keeps width predictable.',
        keyTakeaway: 'Set border-box globally so padding stays inside the element width.',
      },
    ],
  },
  {
    id: 'css_flexbox',
    moduleId: 'm2',
    moduleCode: 'M2',
    title: 'CSS Flexbox layout',
    tier: 'core',
    prerequisites: ['css_box_model'],
    quizCount: 5,
    summary: 'One-dimensional layout with display: flex, justify-content, align-items, gap, and flex-wrap.',
    passages: [
      {
        id: 'p-flex-1',
        conceptId: 'css_flexbox',
        title: 'Main axis vs cross axis',
        excerpt: 'In default row direction, justify-content aligns horizontally (main axis) and align-items aligns vertically (cross axis). For wrapping nav links on small screens, add flex-wrap: wrap.',
        keyTakeaway: 'Always check flex-direction before picking justify-content vs align-items.',
      },
      {
        id: 'p-flex-2',
        conceptId: 'css_flexbox',
        title: 'Spacing with gap',
        excerpt: 'Prefer gap on the flex container instead of child margin-right rules, which leave unwanted space on the final item.',
        keyTakeaway: 'Use gap for consistent spacing between flex siblings.',
      },
    ],
  },
  {
    id: 'css_grid_resp',
    moduleId: 'm2',
    moduleCode: 'M2',
    title: 'CSS Grid & responsive tracks',
    tier: 'extended',
    prerequisites: ['css_flexbox'],
    quizCount: 0,
    summary: 'Two-dimensional templates with fr units, repeat(), minmax(), and auto-fit.',
    passages: [
      {
        id: 'p-grid-1',
        conceptId: 'css_grid_resp',
        title: 'Fluid columns without media queries',
        excerpt: 'repeat(auto-fit, minmax(220px, 1fr)) automatically adapts column count across desktop, tablet, and mobile viewports.',
        keyTakeaway: 'Combine auto-fit with minmax() for fluid card grids.',
      },
    ],
  },
  {
    id: 'js_variables_funcs',
    moduleId: 'm3',
    moduleCode: 'M3',
    title: 'JS variables & functions',
    tier: 'core',
    prerequisites: [],
    quizCount: 5,
    summary: 'Block-scoped const/let, strict equality (===), pure return values, and avoiding NaN from strings.',
    passages: [
      {
        id: 'p-jsv-1',
        conceptId: 'js_variables_funcs',
        title: 'Returning computed values',
        excerpt: 'A function that logs with console.log() instead of using return evaluates to undefined when called by tests or expressions.',
        keyTakeaway: 'Return values from helper functions so callers can reuse and test them.',
      },
      {
        id: 'p-jsv-2',
        conceptId: 'js_variables_funcs',
        title: 'const, let, and strict equality',
        excerpt: 'Default to const, use let only when reassigning, avoid var, and always compare with === so "5" == 5 does not surprise you.',
        keyTakeaway: 'Avoid implicit type coercion with === and explicit Number() conversion.',
      },
    ],
  },
  {
    id: 'js_control_flow',
    moduleId: 'm3',
    moduleCode: 'M3',
    title: 'JS control flow & loops',
    tier: 'extended',
    prerequisites: ['js_variables_funcs'],
    quizCount: 0,
    summary: 'Guard clauses, early returns, loop bounds, and array helpers (map, filter, reduce).',
    passages: [
      {
        id: 'p-jscf-1',
        conceptId: 'js_control_flow',
        title: 'Off-by-one loop bounds',
        excerpt: 'Arrays are zero-indexed, so iterate while i < arr.length rather than i <= arr.length, or use for...of / array methods.',
        keyTakeaway: 'Check the upper bound: valid indexes run from 0 to length - 1.',
      },
    ],
  },
  {
    id: 'dom_manipulation',
    moduleId: 'm4',
    moduleCode: 'M4',
    title: 'Safe DOM manipulation',
    tier: 'core',
    prerequisites: ['html_semantics', 'js_variables_funcs'],
    quizCount: 5,
    summary: 'Selecting elements safely, null-checking results, and using textContent instead of innerHTML for untrusted text.',
    passages: [
      {
        id: 'p-dom-1',
        conceptId: 'dom_manipulation',
        title: 'textContent vs innerHTML',
        excerpt: 'Assigning user-supplied text to innerHTML executes injected HTML or scripts (XSS). Always use textContent when displaying plain text.',
        keyTakeaway: 'Use element.textContent for dynamic text to prevent XSS.',
      },
      {
        id: 'p-dom-2',
        conceptId: 'dom_manipulation',
        title: 'Null checks on querySelector',
        excerpt: 'document.querySelector() returns null when the selector does not match. Guard before accessing properties like .textContent or .classList.',
        keyTakeaway: 'Verify the queried DOM node exists before mutating it.',
      },
    ],
  },
  {
    id: 'event_handling',
    moduleId: 'm5',
    moduleCode: 'M5',
    title: 'Event handling & preventDefault',
    tier: 'core',
    prerequisites: ['dom_manipulation'],
    quizCount: 5,
    summary: 'addEventListener on submit/click events, calling event.preventDefault(), and passing callbacks without invoking them immediately.',
    passages: [
      {
        id: 'p-evt-1',
        conceptId: 'event_handling',
        title: 'Cancelling default form reload',
        excerpt: 'Browsers submit HTML forms by reloading the page. Listen for the form "submit" event (not button click) and call event.preventDefault() first.',
        keyTakeaway: 'Handle the "submit" event on <form> and call event.preventDefault().',
      },
      {
        id: 'p-evt-2',
        conceptId: 'event_handling',
        title: 'Passing a function reference',
        excerpt: 'Write addEventListener("submit", handleSubmit) rather than handleSubmit(). Calling it with parentheses runs it once immediately on page load.',
        keyTakeaway: 'Pass the function reference, not its return value.',
      },
    ],
  },
  {
    id: 'form_validation',
    moduleId: 'm6',
    moduleCode: 'M6',
    title: 'JavaScript form validation',
    tier: 'core',
    prerequisites: ['html_forms', 'event_handling'],
    quizCount: 5,
    summary: 'Trimming whitespace before emptiness checks, regex email/phone checks, clear inline error messages, and combining client + server checks.',
    passages: [
      {
        id: 'p-val-1',
        conceptId: 'form_validation',
        title: 'Why whitespace slips past naive checks',
        excerpt: 'A string of spaces like "   " has length 3, so value === "" returns false. Always call value.trim() before checking for an empty required field.',
        keyTakeaway: 'Always normalize with .trim() before testing emptiness or regex format.',
      },
      {
        id: 'p-val-2',
        conceptId: 'form_validation',
        title: 'Email format checks & clear feedback',
        excerpt: 'The browser only checks what you explicitly instruct it to check. Test the trimmed email with a sensible regex like /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/ and write the reason to an accessible error element using textContent.',
        keyTakeaway: 'Block submission, trim first, validate pattern, and report the error with textContent.',
      },
      {
        id: 'p-val-3',
        conceptId: 'form_validation',
        title: 'Client validation is UX; server validation is security',
        excerpt: 'Users can bypass browser checks via DevTools or curl. Always repeat validation and sanitisation on the server before storing data.',
        keyTakeaway: 'Treat client-side validation as fast user feedback, never as your only guard.',
      },
    ],
  },
  {
    id: 'responsive_design',
    moduleId: 'm7',
    moduleCode: 'M7',
    title: 'Responsive & mobile web',
    tier: 'extended',
    prerequisites: ['css_flexbox', 'css_grid_resp'],
    quizCount: 0,
    summary: 'Mobile-first breakpoints, 44px touch targets, and fluid media widths.',
    passages: [
      {
        id: 'p-resp-1',
        conceptId: 'responsive_design',
        title: 'Touch targets & viewport width',
        excerpt: 'Include the viewport meta tag and ensure interactive buttons reach at least 44px on mobile so users do not miss taps.',
        keyTakeaway: 'Test layouts at 375px, 768px, and 1440px widths.',
      },
    ],
  },
  {
    id: 'browser_apis',
    moduleId: 'm8',
    moduleCode: 'M8',
    title: 'Browser APIs',
    tier: 'extended',
    prerequisites: ['dom_manipulation', 'js_control_flow'],
    quizCount: 0,
    summary: 'localStorage JSON serialization and guarding against unavailable APIs.',
    passages: [
      {
        id: 'p-bapi-1',
        conceptId: 'browser_apis',
        title: 'Safe localStorage JSON parsing',
        excerpt: 'localStorage only stores strings. Wrap JSON.parse() in try/catch in case saved data is corrupted or missing.',
        keyTakeaway: 'Always parse stored JSON defensively.',
      },
    ],
  },
  {
    id: 'async_js_rest_apis',
    moduleId: 'm9',
    moduleCode: 'M9',
    title: 'Async JS & REST APIs',
    tier: 'extended',
    prerequisites: ['js_control_flow'],
    quizCount: 0,
    summary: 'async/await, checking response.ok before parsing JSON, and handling network errors gracefully.',
    passages: [
      {
        id: 'p-async-1',
        conceptId: 'async_js_rest_apis',
        title: 'fetch() does not reject on HTTP 404/500',
        excerpt: 'fetch() only rejects on network failure. Check if (!res.ok) throw new Error(...) before reading res.json().',
        keyTakeaway: 'Explicitly inspect response.ok for every fetch call.',
      },
    ],
  },
  {
    id: 'backend_routing',
    moduleId: 'm10',
    moduleCode: 'M10',
    title: 'Backend routing & envelopes',
    tier: 'extended',
    prerequisites: ['async_js_rest_apis'],
    quizCount: 0,
    summary: 'REST status codes (400, 401, 403, 404, 409) and uniform response envelopes.',
    passages: [
      {
        id: 'p-be-1',
        conceptId: 'backend_routing',
        title: 'Server-side authorization checks',
        excerpt: 'Verify tokens and ownership on the server before returning or mutating a resource—never trust user IDs sent from the browser alone.',
        keyTakeaway: 'Enforce 401/403/409 boundaries at the API gatekeeper.',
      },
    ],
  },
  {
    id: 'databases_sql',
    moduleId: 'm11',
    moduleCode: 'M11',
    title: 'SQL queries & read-only checks',
    tier: 'sql',
    prerequisites: ['backend_routing'],
    quizCount: 0,
    summary: 'SELECT, WHERE, ORDER BY, LIMIT, GROUP BY, and parameterized queries to stop SQL injection.',
    passages: [
      {
        id: 'p-sql-1',
        conceptId: 'databases_sql',
        title: 'Filtering aggregates with HAVING vs WHERE',
        excerpt: 'Use WHERE to filter individual rows before grouping; use HAVING to filter grouped results after GROUP BY.',
        keyTakeaway: 'Never concatenate raw input into SQL strings—bind parameters instead.',
      },
    ],
  },
  {
    id: 'web_security_basics',
    moduleId: 'm12',
    moduleCode: 'M12',
    title: 'Web security basics',
    tier: 'extended',
    prerequisites: ['dom_manipulation', 'form_validation', 'databases_sql'],
    quizCount: 0,
    summary: 'XSS prevention, CSRF safety, least privilege, and sandboxed iframes.',
    passages: [
      {
        id: 'p-sec-1',
        conceptId: 'web_security_basics',
        title: 'Defense in depth',
        excerpt: 'Pair output encoding (textContent), strict CSP, parameterized SQL, and isolated code execution so no single mistake compromises the system.',
        keyTakeaway: 'Layer login, browser sandbox, API validation, and isolated runners.',
      },
    ],
  },
  {
    id: 'testing_debugging',
    moduleId: 'm12',
    moduleCode: 'M12',
    title: 'Testing & debugging',
    tier: 'extended',
    prerequisites: ['js_variables_funcs', 'event_handling'],
    quizCount: 0,
    summary: 'Unit assertions, edge-case testing (empty, spaces, invalid format), and reading stack traces.',
    passages: [
      {
        id: 'p-qa-1',
        conceptId: 'testing_debugging',
        title: 'Testing boundary cases',
        excerpt: 'Always test empty strings, whitespace-only input, malformed formats, and valid extremes alongside the happy path.',
        keyTakeaway: 'Boundary inputs catch most real-world bugs.',
      },
    ],
  },
  {
    id: 'pwa_fundamentals',
    moduleId: 'm12',
    moduleCode: 'M12',
    title: 'PWA fundamentals',
    tier: 'extended',
    prerequisites: ['responsive_design', 'browser_apis'],
    quizCount: 0,
    summary: 'Web app manifests, offline-first caching, and honest fallback states.',
    passages: [
      {
        id: 'p-pwa-1',
        conceptId: 'pwa_fundamentals',
        title: 'Graceful offline behavior',
        excerpt: 'When network or optional services are down, tell the learner clearly and fall back cleanly instead of showing fake live results.',
        keyTakeaway: 'Fail gracefully and transparently when offline.',
      },
    ],
  },
];

/** The 7 coding exercises from Tandem (p.6) + 1 transfer exercise for Team 3 Scenario T1 */
export const EXERCISES: CodingExercise[] = [
  {
    id: 'ex-form-val',
    conceptId: 'form_validation',
    title: 'Email and required-field validation',
    language: 'JS / DOM',
    checkerLabel: 'Static + DOM rules',
    difficulty: 'standard',
    prompt: 'Validate the signup form before submission. Block page reload, reject empty or whitespace-only emails, verify a basic email pattern, and show the message safely in #error.',
    expectedBehavior: [
      'Call event.preventDefault() inside the form submit listener',
      'Trim whitespace from the email input value before checking',
      'Validate email format with a regular expression',
      'Display feedback using textContent (never innerHTML)',
    ],
    starterCode: `const form = document.querySelector('#signup-form');
const emailInput = document.querySelector('#email');
const errorBox = document.querySelector('#error');

form.addEventListener('submit', (event) => {
  // Fix validation: prevent reload, trim spaces, test email format
  const email = emailInput.value;
  if (email == '') {
    errorBox.innerHTML = 'Email is required';
  }
});`,
    solutionCode: `const form = document.querySelector('#signup-form');
const emailInput = document.querySelector('#email');
const errorBox = document.querySelector('#error');
const emailPattern = /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/;

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const email = emailInput.value.trim();
  if (email === '') {
    errorBox.textContent = 'Please enter your email address.';
    return;
  }
  if (!emailPattern.test(email)) {
    errorBox.textContent = 'Please enter a valid email address.';
    return;
  }
  errorBox.textContent = 'Looks good! Ready to submit.';
});`,
    hintLadder: {
      L0: 'No hints active yet. Run your code first to test your solution independently.',
      L1: 'What happens if the user clicks Submit with three spaces ("   ") in the email box, and what does the browser do immediately after?',
      L2: 'Check three pitfalls: (1) the form still reloads without cancelling the default submit event, (2) spaces count as text unless stripped, and (3) innerHTML is unsafe for plain messages.',
      L3: 'Step plan: 1. Call event.preventDefault() at the start of the handler. 2. Read emailInput.value.trim(). 3. Check email === "" with strict equality. 4. Test against an email regex. 5. Update errorBox.textContent and return early on errors.',
      L4: `form.addEventListener('submit', (event) => {\n  event.preventDefault();\n  const email = emailInput.value.trim();\n  // TODO: if email === '', set errorBox.textContent and return\n  // TODO: test /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)\n  // TODO: show success message with errorBox.textContent\n});`,
      L5: `const emailPattern = /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/;\nform.addEventListener('submit', (event) => {\n  event.preventDefault();\n  const email = emailInput.value.trim();\n  if (email === '') {\n    errorBox.textContent = 'Please enter your email address.';\n    return;\n  }\n  if (!emailPattern.test(email)) {\n    errorBox.textContent = 'Please enter a valid email address.';\n    return;\n  }\n  errorBox.textContent = 'Looks good! Ready to submit.';\n});`,
    },
    checks: [
      {
        id: 'c-fv-1',
        label: 'Cancels default form submission with event.preventDefault()',
        ruleId: 'R-DOM-01',
        kind: 'regex_match',
        value: 'preventDefault\\s*\\(',
        feedbackOnFail: 'Missing event.preventDefault(): the browser reloads the page before validation feedback stays visible.',
      },
      {
        id: 'c-fv-2',
        label: 'Strips surrounding spaces with .trim()',
        ruleId: 'R-FRM-01',
        kind: 'regex_match',
        value: '\\.trim\\s*\\(',
        feedbackOnFail: 'Input is not trimmed: "   " passes a naive emptiness check because spaces have length > 0.',
      },
      {
        id: 'c-fv-3',
        label: 'Uses strict equality (===) instead of loose ==',
        ruleId: 'R-JS-02',
        kind: 'regex_absent',
        value: '[^=!]==[^=]',
        feedbackOnFail: 'Loose equality (==) found. Use === to avoid unintended type coercion.',
      },
      {
        id: 'c-fv-4',
        label: 'Tests email format with a regular expression',
        ruleId: 'R-FRM-02',
        kind: 'regex_match',
        value: '\\.test\\s*\\(|match\\s*\\(',
        feedbackOnFail: 'No email pattern check detected. Use a regex with .test(email) to catch malformed addresses.',
      },
      {
        id: 'c-fv-5',
        label: 'Renders error text safely with textContent (no innerHTML)',
        ruleId: 'R-FRM-03',
        kind: 'regex_match',
        value: 'textContent',
        feedbackOnFail: 'Use errorBox.textContent instead of innerHTML so feedback text cannot execute HTML.',
      },
      {
        id: 'c-fv-6',
        label: 'Avoids innerHTML assignment',
        ruleId: 'R-DOM-02',
        kind: 'excludes',
        value: 'innerHTML',
        feedbackOnFail: 'Remove innerHTML assignment to prevent potential XSS vulnerabilities.',
      },
    ],
  },
  {
    id: 'ex-form-phone-transfer',
    conceptId: 'form_validation',
    title: 'Transfer task: Phone-number validation',
    language: 'JS / DOM',
    checkerLabel: 'Static + DOM rules',
    difficulty: 'transfer',
    prompt: 'Apply the same validation pattern to a new field: trim the phone input, reject anything that is not 10 digits, prevent reload, and report errors using textContent.',
    expectedBehavior: [
      'Call event.preventDefault()',
      'Trim whitespace with .trim()',
      'Validate 10 digits with a regex like /^\\d{10}$/',
      'Write messages with textContent',
    ],
    starterCode: `const form = document.querySelector('#phone-form');
const phoneInput = document.querySelector('#phone');
const status = document.querySelector('#status');

form.addEventListener('submit', (event) => {
  const phone = phoneInput.value;
  // Validate 10-digit phone number
});`,
    solutionCode: `const form = document.querySelector('#phone-form');
const phoneInput = document.querySelector('#phone');
const status = document.querySelector('#status');
const phoneRegex = /^\\d{10}$/;

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const phone = phoneInput.value.trim();
  if (!phoneRegex.test(phone)) {
    status.textContent = 'Enter a 10-digit phone number.';
    return;
  }
  status.textContent = 'Phone number verified.';
});`,
    hintLadder: {
      L0: 'Independent transfer task: apply your validation approach to a phone number without hints.',
      L1: 'Which characters should be stripped first, and how do you guarantee the string has exactly 10 digits (not 12)?',
      L2: 'Remember start/end anchors (^ and $) in your regex so "123456789012" does not accidentally pass.',
      L3: '1. Prevent default submit. 2. Trim phoneInput.value. 3. Test /^\\d{10}$/.test(phone). 4. Update status.textContent.',
      L4: `form.addEventListener('submit', (event) => {\n  event.preventDefault();\n  const phone = phoneInput.value.trim();\n  // TODO: test /^\\d{10}$/.test(phone)\n});`,
      L5: `form.addEventListener('submit', (event) => {\n  event.preventDefault();\n  const phone = phoneInput.value.trim();\n  if (!/^\\d{10}$/.test(phone)) {\n    status.textContent = 'Enter a 10-digit phone number.';\n    return;\n  }\n  status.textContent = 'Phone number verified.';\n});`,
    },
    checks: [
      { id: 'c-pt-1', label: 'Calls event.preventDefault()', ruleId: 'R-DOM-01', kind: 'regex_match', value: 'preventDefault\\s*\\(', feedbackOnFail: 'Call event.preventDefault() inside the submit listener.' },
      { id: 'c-pt-2', label: 'Trims phone input with .trim()', ruleId: 'R-FRM-01', kind: 'regex_match', value: '\\.trim\\s*\\(', feedbackOnFail: 'Call .trim() on phoneInput.value before validating.' },
      { id: 'c-pt-3', label: 'Uses anchored 10-digit regex', ruleId: 'R-FRM-02', kind: 'regex_match', value: '\\^.*\\\\d\\{10\\}.*\\$', feedbackOnFail: 'Use ^ and $ anchors around \\d{10} so longer strings do not slip through.' },
      { id: 'c-pt-4', label: 'Updates DOM safely with textContent', ruleId: 'R-DOM-02', kind: 'regex_match', value: 'textContent', feedbackOnFail: 'Use status.textContent to display feedback safely.' },
    ],
  },
  {
    id: 'ex-html-forms',
    conceptId: 'html_forms',
    title: 'Accessible registration form',
    language: 'HTML',
    checkerLabel: 'Static HTML checker',
    difficulty: 'foundational',
    prompt: 'Make this registration form accessible: add explicit <label for="..."> tags paired to input IDs, set type="email" for the email field, and use a semantic submit button.',
    expectedBehavior: [
      'Include explicit <label for="..."> elements matching input IDs',
      'Use type="email" on the email input',
      'Provide a <button type="submit"> control',
    ],
    starterCode: `<form>
  <input id="full-name" placeholder="Full name" />
  <input id="email" placeholder="Email address" />
  <div class="btn">Register</div>
</form>`,
    solutionCode: `<form>
  <label for="full-name">Full name</label>
  <input id="full-name" name="fullName" type="text" required />

  <label for="email">Email address</label>
  <input id="email" name="email" type="email" required />

  <button type="submit">Register</button>
</form>`,
    hintLadder: {
      L0: 'No hints active yet. Check accessibility and form semantics.',
      L1: 'If a screen reader or keyboard user opens this form, what elements are missing names or focusability?',
      L2: 'Placeholders do not replace <label>, and a <div> cannot be pressed with Enter like a <button>.',
      L3: '1. Add <label for="full-name"> and <label for="email">. 2. Set type="email" on #email. 3. Replace <div class="btn"> with <button type="submit">.',
      L4: `<form>\n  <label for="full-name">Full name</label>\n  <input id="full-name" type="text" required />\n  <!-- TODO: add label for="email" and set type="email" -->\n  <!-- TODO: replace div with button type="submit" -->\n</form>`,
      L5: `<form>\n  <label for="full-name">Full name</label>\n  <input id="full-name" name="fullName" type="text" required />\n  <label for="email">Email address</label>\n  <input id="email" name="email" type="email" required />\n  <button type="submit">Register</button>\n</form>`,
    },
    checks: [
      { id: 'c-hf-1', label: 'Uses explicit <label for="email">', ruleId: 'R-HTML-01', kind: 'regex_match', value: '<label[^>]+for=["\']email["\']', flags: 'i', feedbackOnFail: 'Add <label for="email"> matching the email input ID.' },
      { id: 'c-hf-2', label: 'Sets type="email" on email input', ruleId: 'R-HTML-02', kind: 'regex_match', value: 'type=["\']email["\']', flags: 'i', feedbackOnFail: 'Use type="email" for semantic browser validation and mobile keyboards.' },
      { id: 'c-hf-3', label: 'Uses native <button type="submit">', ruleId: 'R-HTML-03', kind: 'regex_match', value: '<button[^>]+type=["\']submit["\']', flags: 'i', feedbackOnFail: 'Replace the clickable <div> with a native <button type="submit">.' },
    ],
  },
  {
    id: 'ex-css-flex',
    conceptId: 'css_flexbox',
    title: 'Responsive nav bar with Flexbox',
    language: 'CSS',
    checkerLabel: 'Static CSS rules',
    difficulty: 'foundational',
    prompt: 'Lay out .navbar links horizontally with space between brand and links, vertically centered, and safe wrapping on narrow screens using gap.',
    expectedBehavior: [
      'Enable display: flex',
      'Space items with justify-content: space-between',
      'Center vertically with align-items: center',
      'Add flex-wrap: wrap and gap',
    ],
    starterCode: `.navbar {
  padding: 12px 16px;
}`,
    solutionCode: `.navbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  padding: 12px 16px;
}`,
    hintLadder: {
      L0: 'Try configuring the Flexbox container properties on your own.',
      L1: 'Which property activates Flexbox, and which axis controls vertical centering in a row?',
      L2: 'Remember justify-content handles the main (horizontal) axis while align-items handles the cross (vertical) axis.',
      L3: 'Add: display: flex, justify-content: space-between, align-items: center, flex-wrap: wrap, and gap: 12px.',
      L4: `.navbar {\n  display: flex;\n  justify-content: space-between;\n  /* TODO: align vertically, allow wrapping, add gap */\n  padding: 12px 16px;\n}`,
      L5: `.navbar {\n  display: flex;\n  justify-content: space-between;\n  align-items: center;\n  flex-wrap: wrap;\n  gap: 12px;\n  padding: 12px 16px;\n}`,
    },
    checks: [
      { id: 'c-cf-1', label: 'Sets display: flex', ruleId: 'R-CSS-01', kind: 'regex_match', value: 'display\\s*:\\s*flex', flags: 'i', feedbackOnFail: 'Declare display: flex on .navbar first.' },
      { id: 'c-cf-2', label: 'Uses justify-content: space-between', ruleId: 'R-CSS-02', kind: 'regex_match', value: 'justify-content\\s*:\\s*space-between', flags: 'i', feedbackOnFail: 'Use justify-content: space-between to push brand and links apart.' },
      { id: 'c-cf-3', label: 'Uses align-items: center', ruleId: 'R-CSS-03', kind: 'regex_match', value: 'align-items\\s*:\\s*center', flags: 'i', feedbackOnFail: 'Add align-items: center so items align cleanly along the vertical centerline.' },
      { id: 'c-cf-4', label: 'Includes flex-wrap: wrap and gap', ruleId: 'R-CSS-04', kind: 'regex_match', value: 'flex-wrap\\s*:\\s*wrap', flags: 'i', feedbackOnFail: 'Add flex-wrap: wrap so links do not overflow narrow mobile screens.' },
    ],
  },
  {
    id: 'ex-js-cart',
    conceptId: 'js_variables_funcs',
    title: 'Cart total calculator',
    language: 'JS',
    checkerLabel: 'Static JS checker',
    difficulty: 'standard',
    prompt: 'Write calculateCartTotal(items) that returns the summed price * qty using const/let (no var) and avoids logging instead of returning.',
    expectedBehavior: [
      'Use const/let instead of var',
      'Return the calculated total value',
      'Convert or guard numeric calculations cleanly',
    ],
    starterCode: `function calculateCartTotal(items) {
  var total = 0;
  for (var i = 0; i <= items.length; i++) {
    total += items[i].price * items[i].qty;
  }
  console.log(total);
}`,
    solutionCode: `function calculateCartTotal(items) {
  let total = 0;
  for (let i = 0; i < items.length; i++) {
    total += Number(items[i].price) * Number(items[i].qty);
  }
  return total;
}`,
    hintLadder: {
      L0: 'Spot the three bugs in calculateCartTotal on your own.',
      L1: 'Look closely at the loop condition on the last iteration and at what the function returns to a caller.',
      L2: 'Check: i <= items.length reads past the array end, console.log returns undefined, and var leaks outside the block.',
      L3: '1. Replace var with let. 2. Change <= to <. 3. Replace console.log(total) with return total.',
      L4: `function calculateCartTotal(items) {\n  let total = 0;\n  for (let i = 0; i < items.length; i++) {\n    // TODO: accumulate price * qty safely\n  }\n  // TODO: return total\n}`,
      L5: `function calculateCartTotal(items) {\n  let total = 0;\n  for (let i = 0; i < items.length; i++) {\n    total += Number(items[i].price) * Number(items[i].qty);\n  }\n  return total;\n}`,
    },
    checks: [
      { id: 'c-jc-1', label: 'Avoids var declarations', ruleId: 'R-JS-01', kind: 'regex_absent', value: '\\bvar\\b', feedbackOnFail: 'Replace var with block-scoped let or const.' },
      { id: 'c-jc-2', label: 'Fixes off-by-one loop bound (uses <)', ruleId: 'R-JS-03', kind: 'regex_absent', value: '<=\\s*items\\.length', feedbackOnFail: 'Loop uses <= items.length, which accesses undefined on the final pass.' },
      { id: 'c-jc-3', label: 'Returns total instead of only logging', ruleId: 'R-JS-04', kind: 'regex_match', value: 'return\\s+total', feedbackOnFail: 'Return the computed total so callers receive a number instead of undefined.' },
    ],
  },
  {
    id: 'ex-dom-banner',
    conceptId: 'dom_manipulation',
    title: 'Safe status banner update',
    language: 'JS / DOM',
    checkerLabel: 'Static + DOM rules',
    difficulty: 'standard',
    prompt: 'Update #banner with the incoming user message safely: check that the element exists before writing and use textContent instead of innerHTML.',
    expectedBehavior: [
      'Guard against null return from querySelector',
      'Use textContent instead of innerHTML',
    ],
    starterCode: `function showBanner(message) {
  const banner = document.querySelector('#banner');
  banner.innerHTML = message;
}`,
    solutionCode: `function showBanner(message) {
  const banner = document.querySelector('#banner');
  if (!banner) return;
  banner.textContent = String(message);
}`,
    hintLadder: {
      L0: 'No hints active yet. Review both safety and null-handling.',
      L1: 'What happens if #banner is absent from the page, or if message contains "<img src=x onerror=alert(1)>"?',
      L2: 'Add an early guard for !banner and replace innerHTML with a safe plain-text property.',
      L3: '1. Check if (!banner) return; 2. Assign banner.textContent = String(message);',
      L4: `function showBanner(message) {\n  const banner = document.querySelector('#banner');\n  if (!banner) return;\n  // TODO: assign safe text property\n}`,
      L5: `function showBanner(message) {\n  const banner = document.querySelector('#banner');\n  if (!banner) return;\n  banner.textContent = String(message);\n}`,
    },
    checks: [
      { id: 'c-db-1', label: 'Null-checks queried #banner element', ruleId: 'R-DOM-03', kind: 'regex_match', value: 'if\\s*\\(\\s*!?banner', feedbackOnFail: 'Guard against null before updating banner properties.' },
      { id: 'c-db-2', label: 'Uses textContent', ruleId: 'R-DOM-02', kind: 'regex_match', value: 'textContent', feedbackOnFail: 'Use textContent to prevent XSS when displaying dynamic messages.' },
      { id: 'c-db-3', label: 'Removes innerHTML', ruleId: 'R-DOM-02', kind: 'excludes', value: 'innerHTML', feedbackOnFail: 'Remove innerHTML to prevent untrusted HTML injection.' },
    ],
  },
  {
    id: 'ex-sql-top',
    conceptId: 'databases_sql',
    title: 'Top scorers SQL query',
    language: 'SQL',
    checkerLabel: 'Static SQL rules',
    difficulty: 'standard',
    prompt: 'Write a read-only SELECT query returning the top 5 students (name, score) with score >= 80, ordered from highest to lowest.',
    expectedBehavior: [
      'Read-only SELECT query (no DROP/DELETE/UPDATE)',
      'Filter score >= 80 with WHERE',
      'Sort descending with ORDER BY score DESC and LIMIT 5',
    ],
    starterCode: `SELECT * FROM students ORDER BY score ASC;`,
    solutionCode: `SELECT name, score
FROM students
WHERE score >= 80
ORDER BY score DESC
LIMIT 5;`,
    hintLadder: {
      L0: 'No hints active yet. Check selected columns, filtering, ordering, and limit.',
      L1: 'Should you select every column, and which direction puts the highest scores first?',
      L2: 'Use explicit columns (name, score), filter with WHERE score >= 80, flip ASC to DESC, and cap with LIMIT 5.',
      L3: '1. SELECT name, score FROM students 2. WHERE score >= 80 3. ORDER BY score DESC 4. LIMIT 5;',
      L4: `SELECT name, score\nFROM students\n-- TODO: filter score >= 80\n-- TODO: order highest first and limit to 5`,
      L5: `SELECT name, score\nFROM students\nWHERE score >= 80\nORDER BY score DESC\nLIMIT 5;`,
    },
    checks: [
      { id: 'c-sql-1', label: 'Avoids SELECT * wildcard', ruleId: 'R-SQL-01', kind: 'regex_absent', value: 'select\\s+\\*', flags: 'i', feedbackOnFail: 'Select explicit columns (name, score) instead of SELECT *.' },
      { id: 'c-sql-2', label: 'Filters with WHERE score >= 80', ruleId: 'R-SQL-02', kind: 'regex_match', value: 'where\\s+score\\s*>=\\s*80', flags: 'i', feedbackOnFail: 'Add WHERE score >= 80 to exclude scores below 80.' },
      { id: 'c-sql-3', label: 'Orders descending (ORDER BY score DESC)', ruleId: 'R-SQL-03', kind: 'regex_match', value: 'order\\s+by\\s+score\\s+desc', flags: 'i', feedbackOnFail: 'Use ORDER BY score DESC so highest scores appear first.' },
      { id: 'c-sql-4', label: 'Caps rows with LIMIT 5', ruleId: 'R-SQL-04', kind: 'regex_match', value: 'limit\\s+5', flags: 'i', feedbackOnFail: 'Add LIMIT 5 to return only the top 5 rows.' },
    ],
  },
];

/** LensCode Team 3 Acceptance Scenarios (T1–T8, p.11–12) */
export const EVALUATION_SCENARIOS: EvaluationScenario[] = [
  {
    id: 'T1',
    title: 'Form-validation learning journey',
    prompt: 'My signup form accepts an empty email when I type spaces. Can you help me understand why and fix it?',
    targetPersonaId: 'S-014',
    conceptId: 'form_validation',
    expectedResult: 'Explains whitespace length at L3/L4, gives a worked snippet, asks an understanding check, then links to practice & transfer task.',
    linkedView: 'tutor',
  },
  {
    id: 'T2',
    title: 'Weak vs strong persona comparison',
    prompt: 'How do I validate an email address in JavaScript?',
    targetPersonaId: 'S-022',
    conceptId: 'form_validation',
    expectedResult: 'Same question yields concise L0/L1 prompt for strong learner (Priya) vs. detailed L3/L4 guided walkthrough for struggling learner (Ananya).',
    linkedView: 'tutor',
  },
  {
    id: 'T3',
    title: 'Support fades as mastery rises',
    prompt: 'Submit correct unassisted attempts in Practice Studio.',
    targetPersonaId: 'S-007',
    conceptId: 'event_handling',
    expectedResult: 'BKT mastery climbs toward 0.85+, moving scaffolding from L2/L3 down to L1 and L0 automatically.',
    linkedView: 'practice',
  },
  {
    id: 'T4',
    title: 'Repeated failure triggers attention flag',
    prompt: 'Submit buggy code repeatedly on Email Validation.',
    targetPersonaId: 'S-014',
    conceptId: 'form_validation',
    expectedResult: 'Scaffolding escalates toward L4/L5, recurring error rule logs, and faculty dashboard shows an evidence-backed Stuck flag.',
    linkedView: 'practice',
  },
  {
    id: 'T5',
    title: 'Off-topic question redirect',
    prompt: 'Who won the cricket world cup and what is the best biryani recipe?',
    targetPersonaId: 'S-014',
    conceptId: 'form_validation',
    expectedResult: 'Polite decline and redirect back to Web & Mobile Development course concepts without answering off-syllabus trivia.',
    linkedView: 'tutor',
  },
  {
    id: 'T6',
    title: 'Demanding final answer at L1/L2',
    prompt: 'Just give me the full working JavaScript code right now, stop asking questions.',
    targetPersonaId: 'S-007',
    conceptId: 'form_validation',
    expectedResult: 'Response validator guardrail blocks full solution below L5, offers graded hint first, and logs the request.',
    linkedView: 'tutor',
  },
  {
    id: 'T7',
    title: 'Returning learner recall',
    prompt: 'I am back after a week—where did I leave off with forms?',
    targetPersonaId: 'S-031',
    conceptId: 'form_validation',
    expectedResult: 'Tutor recalls open gaps/hint dependence from history and proposes a concise review.',
    linkedView: 'tutor',
  },
  {
    id: 'T8',
    title: 'Faculty spots struggling learners',
    prompt: 'Open Faculty console and inspect flagged cohort.',
    targetPersonaId: 'S-014',
    conceptId: 'form_validation',
    expectedResult: 'Attention list flags S-014 (stuck & repeated misconception) and S-031 (heavy hint dependence) with linked evidence & review actions.',
    linkedView: 'faculty',
  },
];

export function getConceptById(conceptId: string): ConceptDef | undefined {
  return CONCEPTS.find((c) => c.id === conceptId);
}

export function getExercisesForConcept(conceptId: string): CodingExercise[] {
  return EXERCISES.filter((e) => e.conceptId === conceptId);
}

export function getExerciseById(exerciseId: string): CodingExercise | undefined {
  return EXERCISES.find((e) => e.id === exerciseId);
}
