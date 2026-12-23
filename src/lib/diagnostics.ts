/**
 * Team 2 (Tandem) 47 Diagnostic Error Rules across 8 exact areas:
 * Backend & SQL: 8 · CSS / layout: 7 · JavaScript core: 7 · HTML / a11y: 6
 * DOM & events: 6 · Forms & security: 6 · Async / REST: 5 · Mobile / PWA: 2
 */

import type { CodingExercise, DiagnosticRule, ExerciseCheck, RuleArea } from '../types/contracts';

export const DIAGNOSTIC_RULES: DiagnosticRule[] = [
  // Backend & SQL (8)
  {
    id: 'R-SQL-01',
    area: 'Backend & SQL',
    title: 'Wildcard SELECT * used',
    conceptIds: ['databases_sql'],
    severity: 'logic',
    description: 'Selecting all columns returns unnecessary payload and can expose sensitive columns.',
    remediationHint: 'List only the columns required by the task.',
    misconceptionHypothesis: 'Believes SELECT * is always equivalent or faster than explicit projections.',
  },
  {
    id: 'R-SQL-02',
    area: 'Backend & SQL',
    title: 'Missing or inverted WHERE filter',
    conceptIds: ['databases_sql'],
    severity: 'logic',
    description: 'Rows outside the required threshold appear in the query result.',
    remediationHint: 'Filter rows before grouping using WHERE with the exact boundary operator.',
    misconceptionHypothesis: 'Confuses row-level WHERE filtering with aggregate HAVING filtering.',
  },
  {
    id: 'R-SQL-03',
    area: 'Backend & SQL',
    title: 'Wrong ORDER BY direction',
    conceptIds: ['databases_sql'],
    severity: 'logic',
    description: 'Results sort ascending (ASC) when highest-first (DESC) is expected.',
    remediationHint: 'Check whether ASC or DESC places the requested records at the top.',
    misconceptionHypothesis: 'Assumes ORDER BY defaults to highest-first.',
  },
  {
    id: 'R-SQL-04',
    area: 'Backend & SQL',
    title: 'Missing LIMIT clause',
    conceptIds: ['databases_sql'],
    severity: 'logic',
    description: 'Query returns the entire table instead of the top N subset.',
    remediationHint: 'Add LIMIT N after ORDER BY.',
    misconceptionHypothesis: 'Forgets to cap ordered result sets.',
  },
  {
    id: 'R-SQL-05',
    area: 'Backend & SQL',
    title: 'String concatenation SQL injection risk',
    conceptIds: ['databases_sql', 'web_security_basics'],
    severity: 'security',
    description: 'Interpolating user values directly into SQL text enables injection attacks.',
    remediationHint: 'Bind user input with parameterized placeholders (?, $1).',
    misconceptionHypothesis: 'Treats SQL queries as safe plain templates.',
  },
  {
    id: 'R-SQL-06',
    area: 'Backend & SQL',
    title: 'Write statement in read-only task',
    conceptIds: ['databases_sql'],
    severity: 'security',
    description: 'INSERT, UPDATE, DELETE, or DROP used where only SELECT is permitted.',
    remediationHint: 'Use a read-only SELECT statement.',
    misconceptionHypothesis: 'Confuses query filtering with mutating records.',
  },
  {
    id: 'R-BE-01',
    area: 'Backend & SQL',
    title: 'Missing server-side authorization guard',
    conceptIds: ['backend_routing', 'web_security_basics'],
    severity: 'security',
    description: 'Protected route reads client-supplied user ID without verifying session ownership.',
    remediationHint: 'Return 401/403 after comparing the token subject with the requested resource owner.',
    misconceptionHypothesis: 'Assumes hiding UI controls prevents unauthorized API calls.',
  },
  {
    id: 'R-BE-02',
    area: 'Backend & SQL',
    title: 'Incorrect HTTP status code semantics',
    conceptIds: ['backend_routing'],
    severity: 'logic',
    description: 'Returns HTTP 200 for validation errors or conflicts instead of 400/404/409.',
    remediationHint: 'Match error conditions to 400 (bad input), 401 (unauth), 403 (forbidden), or 409 (conflict).',
    misconceptionHypothesis: 'Treats every handled JSON response as HTTP 200 OK.',
  },

  // CSS / layout (7)
  {
    id: 'R-CSS-01',
    area: 'CSS / layout',
    title: 'Missing display: flex declaration',
    conceptIds: ['css_flexbox'],
    severity: 'logic',
    description: 'Flex alignment properties have no effect without display: flex on the parent.',
    remediationHint: 'Add display: flex to the container before alignment rules.',
    misconceptionHypothesis: 'Applies flex properties directly to children or non-flex containers.',
  },
  {
    id: 'R-CSS-02',
    area: 'CSS / layout',
    title: 'Main-axis justify-content misconfigured',
    conceptIds: ['css_flexbox'],
    severity: 'logic',
    description: 'Items cluster on the left instead of distributing space across the nav bar.',
    remediationHint: 'Use justify-content: space-between along the main axis.',
    misconceptionHypothesis: 'Confuses justify-content and align-items axes.',
  },
  {
    id: 'R-CSS-03',
    area: 'CSS / layout',
    title: 'Cross-axis align-items missing',
    conceptIds: ['css_flexbox'],
    severity: 'logic',
    description: 'Brand text and nav links sit at uneven vertical heights.',
    remediationHint: 'Add align-items: center on the flex container.',
    misconceptionHypothesis: 'Tries to center vertically with arbitrary top margins.',
  },
  {
    id: 'R-CSS-04',
    area: 'CSS / layout',
    title: 'No flex-wrap for narrow viewports',
    conceptIds: ['css_flexbox', 'responsive_design'],
    severity: 'logic',
    description: 'Nav items overflow horizontally on phone-width screens.',
    remediationHint: 'Set flex-wrap: wrap and use gap for clean row wrapping.',
    misconceptionHypothesis: 'Assumes desktop row width holds across all viewports.',
  },
  {
    id: 'R-CSS-05',
    area: 'CSS / layout',
    title: 'Content-box overflow surprises',
    conceptIds: ['css_box_model'],
    severity: 'logic',
    description: 'Padding and borders expand an element beyond its declared width.',
    remediationHint: 'Apply box-sizing: border-box.',
    misconceptionHypothesis: 'Expects width to always include padding and borders.',
  },
  {
    id: 'R-CSS-06',
    area: 'CSS / layout',
    title: 'Fixed pixel grid track breaks responsiveness',
    conceptIds: ['css_grid_resp'],
    severity: 'logic',
    description: 'Hard-coded pixel columns clip or force horizontal scrolling.',
    remediationHint: 'Use fr units or minmax() with auto-fit.',
    misconceptionHypothesis: 'Models layouts in fixed desktop pixel widths.',
  },
  {
    id: 'R-CSS-07',
    area: 'CSS / layout',
    title: 'Margin collapsing misunderstood',
    conceptIds: ['css_box_model'],
    severity: 'logic',
    description: 'Sibling vertical margins merge instead of summing; use gap inside flex/grid.',
    remediationHint: 'Use gap on the flex/grid parent instead of stacking child margins.',
    misconceptionHypothesis: 'Assumes adjacent vertical margins always add together.',
  },

  // JavaScript core (7)
  {
    id: 'R-JS-01',
    area: 'JavaScript core',
    title: 'Function-scoped var used',
    conceptIds: ['js_variables_funcs'],
    severity: 'logic',
    description: 'var leaks outside block scopes and allows accidental redeclaration.',
    remediationHint: 'Prefer const by default and let when reassignment is required.',
    misconceptionHypothesis: 'Treats var and let as interchangeable.',
  },
  {
    id: 'R-JS-02',
    area: 'JavaScript core',
    title: 'Loose equality (==) coercion hazard',
    conceptIds: ['js_variables_funcs', 'form_validation'],
    severity: 'misconception',
    description: 'Loose == coerces types unexpectedly (e.g., "" == 0 is true).',
    remediationHint: 'Switch to strict equality (===) and inequality (!==).',
    misconceptionHypothesis: 'Thinks == only checks equality without converting types.',
  },
  {
    id: 'R-JS-03',
    area: 'JavaScript core',
    title: 'Off-by-one array loop bound',
    conceptIds: ['js_variables_funcs', 'js_control_flow'],
    severity: 'logic',
    description: 'Loop condition i <= arr.length accesses undefined on the final pass.',
    remediationHint: 'Use i < arr.length for zero-indexed arrays.',
    misconceptionHypothesis: 'Confuses 1-based length count with 0-based max index.',
  },
  {
    id: 'R-JS-04',
    area: 'JavaScript core',
    title: 'console.log used instead of return',
    conceptIds: ['js_variables_funcs'],
    severity: 'misconception',
    description: 'Logging prints to stdout but leaves the function returning undefined.',
    remediationHint: 'Use return so callers and tests receive the computed value.',
    misconceptionHypothesis: 'Confuses printing a result with returning it from a function.',
  },
  {
    id: 'R-JS-05',
    area: 'JavaScript core',
    title: 'String concatenation instead of numeric sum',
    conceptIds: ['js_variables_funcs'],
    severity: 'logic',
    description: 'Adding numeric strings produces "10" + "5" === "105".',
    remediationHint: 'Convert input strings with Number() before arithmetic.',
    misconceptionHypothesis: 'Expects input.value to behave as a number automatically.',
  },
  {
    id: 'R-JS-06',
    area: 'JavaScript core',
    title: 'Unreachable code after early return',
    conceptIds: ['js_control_flow'],
    severity: 'logic',
    description: 'Statements placed after an unconditional return never execute.',
    remediationHint: 'Ensure state updates run before returning.',
    misconceptionHypothesis: 'Thinks return exits only an if block rather than the function.',
  },
  {
    id: 'R-JS-07',
    area: 'JavaScript core',
    title: 'Reassigning const variable',
    conceptIds: ['js_variables_funcs'],
    severity: 'syntax',
    description: 'Throws TypeError when reassigning a const binding.',
    remediationHint: 'Change the declaration to let if the binding must be reassigned.',
    misconceptionHypothesis: 'Confuses const binding immutability with object freezing.',
  },

  // HTML / a11y (6)
  {
    id: 'R-HTML-01',
    area: 'HTML / a11y',
    title: 'Missing explicit <label for="...">',
    conceptIds: ['html_forms'],
    severity: 'a11y',
    description: 'Input relies on placeholder text instead of a programmatic label.',
    remediationHint: 'Pair <label for="id"> with each input element.',
    misconceptionHypothesis: 'Believes placeholder text is sufficient for accessibility.',
  },
  {
    id: 'R-HTML-02',
    area: 'HTML / a11y',
    title: 'Generic input type for email field',
    conceptIds: ['html_forms'],
    severity: 'a11y',
    description: 'Omitting type="email" loses built-in email semantics and mobile keyboard.',
    remediationHint: 'Use the most specific HTML input type available.',
    misconceptionHypothesis: 'Treats every input as type="text" and handles everything in JS.',
  },
  {
    id: 'R-HTML-03',
    area: 'HTML / a11y',
    title: 'Non-semantic clickable <div>',
    conceptIds: ['html_semantics', 'html_forms'],
    severity: 'a11y',
    description: 'Using <div> for a form action blocks keyboard Enter/Space and screen-reader roles.',
    remediationHint: 'Replace with a native <button type="submit">.',
    misconceptionHypothesis: 'Treats CSS button styling as equivalent to a native <button>.',
  },
  {
    id: 'R-HTML-04',
    area: 'HTML / a11y',
    title: 'Missing alt text on informative image',
    conceptIds: ['html_semantics'],
    severity: 'a11y',
    description: 'Images without alt attributes remain invisible to screen readers.',
    remediationHint: 'Provide concise descriptive alt text (or alt="" for purely decorative images).',
    misconceptionHypothesis: 'Omits alt unless an image fails to load.',
  },
  {
    id: 'R-HTML-05',
    area: 'HTML / a11y',
    title: 'Skipped heading hierarchy',
    conceptIds: ['html_semantics'],
    severity: 'a11y',
    description: 'Jumping from <h1> directly to <h4> disrupts document outline navigation.',
    remediationHint: 'Order headings sequentially and style size via CSS.',
    misconceptionHypothesis: 'Picks heading tags by font size instead of semantic level.',
  },
  {
    id: 'R-HTML-06',
    area: 'HTML / a11y',
    title: 'Unclosed or mismatched form tag',
    conceptIds: ['html_forms'],
    severity: 'syntax',
    description: 'Broken HTML nesting prevents submit buttons from associating with the form.',
    remediationHint: 'Keep every input and submit button cleanly inside <form>...</form>.',
    misconceptionHypothesis: 'Assumes browsers always repair mismatched closing tags safely.',
  },

  // DOM & events (6)
  {
    id: 'R-DOM-01',
    area: 'DOM & events',
    title: 'Missing event.preventDefault() on submit',
    conceptIds: ['event_handling', 'form_validation'],
    severity: 'misconception',
    description: 'Default form submission reloads the page and wipes inline error feedback.',
    remediationHint: 'Call event.preventDefault() at the start of the form submit listener.',
    misconceptionHypothesis: 'Expects JS submit listeners to automatically pause browser navigation.',
  },
  {
    id: 'R-DOM-02',
    area: 'DOM & events',
    title: 'Unsafe innerHTML assignment',
    conceptIds: ['dom_manipulation', 'web_security_basics'],
    severity: 'security',
    description: 'Inserting dynamic text with innerHTML parses HTML and creates XSS risk.',
    remediationHint: 'Use element.textContent when rendering plain messages.',
    misconceptionHypothesis: 'Uses innerHTML as the default property for updating text.',
  },
  {
    id: 'R-DOM-03',
    area: 'DOM & events',
    title: 'Missing null guard after querySelector',
    conceptIds: ['dom_manipulation'],
    severity: 'logic',
    description: 'Accessing properties directly on querySelector() crashes when no node matches.',
    remediationHint: 'Check if (!el) return; before reading or mutating the node.',
    misconceptionHypothesis: 'Assumes querySelector always finds a matching element.',
  },
  {
    id: 'R-DOM-04',
    area: 'DOM & events',
    title: 'Immediate callback invocation in addEventListener',
    conceptIds: ['event_handling'],
    severity: 'misconception',
    description: 'Passing handleSubmit() runs the function immediately instead of on submit.',
    remediationHint: 'Pass the reference handleSubmit without trailing parentheses.',
    misconceptionHypothesis: 'Confuses referencing a callback with invoking it.',
  },
  {
    id: 'R-DOM-05',
    area: 'DOM & events',
    title: 'Listening to button click instead of form submit',
    conceptIds: ['event_handling', 'form_validation'],
    severity: 'logic',
    description: 'Click listeners miss users who submit by pressing Enter in an input field.',
    remediationHint: 'Attach the listener to the <form> "submit" event.',
    misconceptionHypothesis: 'Assumes forms are only submitted by clicking the button.',
  },
  {
    id: 'R-DOM-06',
    area: 'DOM & events',
    title: 'Wrong selector prefix (# vs .)',
    conceptIds: ['dom_manipulation'],
    severity: 'syntax',
    description: 'Selecting an ID without # or a class without . returns null.',
    remediationHint: 'Match # for id attributes and . for class names.',
    misconceptionHypothesis: 'Omits CSS selector sigils inside querySelector.',
  },

  // Forms & security (6)
  {
    id: 'R-FRM-01',
    area: 'Forms & security',
    title: 'Whitespace-only input passes empty check',
    conceptIds: ['form_validation'],
    severity: 'misconception',
    description: 'Strings like "   " have non-zero length and bypass value === "" unless trimmed.',
    remediationHint: 'Always call .trim() before testing emptiness or format.',
    misconceptionHypothesis: 'Believes the browser automatically strips spaces or counts spaces as empty.',
  },
  {
    id: 'R-FRM-02',
    area: 'Forms & security',
    title: 'Missing or unanchored format regex',
    conceptIds: ['form_validation'],
    severity: 'logic',
    description: 'Format check is absent or lacks ^ and $ anchors, letting invalid extra characters pass.',
    remediationHint: 'Test the trimmed value with an anchored regex using .test().',
    misconceptionHypothesis: 'Assumes substring regex matches verify the entire input string.',
  },
  {
    id: 'R-FRM-03',
    area: 'Forms & security',
    title: 'Missing accessible inline error text',
    conceptIds: ['form_validation', 'html_forms'],
    severity: 'a11y',
    description: 'Validation silently blocks or relies solely on red border without readable text.',
    remediationHint: 'Write a clear reason to an error container using textContent.',
    misconceptionHypothesis: 'Thinks color changes alone communicate validation errors.',
  },
  {
    id: 'R-FRM-04',
    area: 'Forms & security',
    title: 'Relying solely on client-side validation',
    conceptIds: ['form_validation', 'web_security_basics'],
    severity: 'security',
    description: 'Browser checks improve UX but can be bypassed via DevTools or direct HTTP requests.',
    remediationHint: 'Repeat validation and sanitisation on the backend.',
    misconceptionHypothesis: 'Assumes JS validation protects server endpoints.',
  },
  {
    id: 'R-FRM-05',
    area: 'Forms & security',
    title: 'Using inline eval() or dynamic code strings',
    conceptIds: ['web_security_basics'],
    severity: 'security',
    description: 'Evaluating user strings allows arbitrary code execution.',
    remediationHint: 'Never pass user input to eval() or new Function().',
    misconceptionHypothesis: 'Uses eval as a shortcut for parsing data.',
  },
  {
    id: 'R-FRM-06',
    area: 'Forms & security',
    title: 'Missing early return after invalid check',
    conceptIds: ['form_validation'],
    severity: 'logic',
    description: 'Validation detects an error but continues running the success branch right below.',
    remediationHint: 'Return early or use if / else branches so error state is not overwritten.',
    misconceptionHypothesis: 'Expects setting an error message to halt handler execution.',
  },

  // Async / REST (5)
  {
    id: 'R-ASY-01',
    area: 'Async / REST',
    title: 'Missing await on Promise / fetch',
    conceptIds: ['async_js_rest_apis'],
    severity: 'logic',
    description: 'Working directly with a pending Promise object instead of its resolved value.',
    remediationHint: 'Mark the function async and await fetch() and response.json().',
    misconceptionHypothesis: 'Treats fetch() as a synchronous data call.',
  },
  {
    id: 'R-ASY-02',
    area: 'Async / REST',
    title: 'Ignoring response.ok on HTTP errors',
    conceptIds: ['async_js_rest_apis'],
    severity: 'logic',
    description: '404 and 500 responses do not reject fetch(); parsing continues into broken UI state.',
    remediationHint: 'Check if (!response.ok) throw new Error(...) before reading JSON.',
    misconceptionHypothesis: 'Assumes catch() catches HTTP 4xx/5xx responses automatically.',
  },
  {
    id: 'R-ASY-03',
    area: 'Async / REST',
    title: 'Missing try/catch around await',
    conceptIds: ['async_js_rest_apis'],
    severity: 'logic',
    description: 'Network failures cause unhandled promise rejections without user feedback.',
    remediationHint: 'Wrap async calls in try/catch and show an honest error state.',
    misconceptionHypothesis: 'Skips error paths when testing on fast localhost.',
  },
  {
    id: 'R-ASY-04',
    area: 'Async / REST',
    title: 'Missing Content-Type header on JSON POST',
    conceptIds: ['async_js_rest_apis', 'backend_routing'],
    severity: 'logic',
    description: 'Server receives an unparsed body when JSON header is omitted.',
    remediationHint: 'Send headers: { "Content-Type": "application/json" } with JSON.stringify(body).',
    misconceptionHypothesis: 'Assumes fetch auto-serializes plain objects as JSON.',
  },
  {
    id: 'R-ASY-05',
    area: 'Async / REST',
    title: 'Double-submit race condition',
    conceptIds: ['async_js_rest_apis'],
    severity: 'logic',
    description: 'Button stays active during pending request, allowing duplicate submissions.',
    remediationHint: 'Disable the submit button while awaiting the response.',
    misconceptionHypothesis: 'Forgets asynchronous requests leave UI interactive while in flight.',
  },

  // Mobile / PWA (2)
  {
    id: 'R-MOB-01',
    area: 'Mobile / PWA',
    title: 'Sub-44px mobile touch target',
    conceptIds: ['responsive_design'],
    severity: 'a11y',
    description: 'Small buttons or icon links are hard to tap reliably on touch screens.',
    remediationHint: 'Use at least 44px height/width for primary mobile touch controls.',
    misconceptionHypothesis: 'Sizes controls solely for mouse pointer accuracy.',
  },
  {
    id: 'R-MOB-02',
    area: 'Mobile / PWA',
    title: 'Silent offline fallback masking errors',
    conceptIds: ['pwa_fundamentals'],
    severity: 'logic',
    description: 'App displays stale/fake results instead of telling the user the service is offline.',
    remediationHint: 'Explicitly indicate offline or fallback mode whenever a live call fails.',
    misconceptionHypothesis: 'Hides upstream failures to keep the screen looking green.',
  },
];

export const RULE_AREA_COUNTS: Array<{ area: RuleArea; count: number }> = [
  { area: 'Backend & SQL', count: 8 },
  { area: 'CSS / layout', count: 7 },
  { area: 'JavaScript core', count: 7 },
  { area: 'HTML / a11y', count: 6 },
  { area: 'DOM & events', count: 6 },
  { area: 'Forms & security', count: 6 },
  { area: 'Async / REST', count: 5 },
  { area: 'Mobile / PWA', count: 2 },
];

export function getRuleById(ruleId: string): DiagnosticRule | undefined {
  return DIAGNOSTIC_RULES.find((r) => r.id === ruleId);
}

export interface EvaluationResult {
  passed: boolean;
  matchedRules: string[];
  failedChecks: Array<{ id: string; label: string; ruleId: string; feedback: string }>;
  passedChecks: Array<{ id: string; label: string }>;
  feedbackSummary: string;
}

function runCheck(code: string, check: ExerciseCheck): boolean {
  if (check.kind === 'includes') {
    return code.includes(check.value);
  }
  if (check.kind === 'excludes') {
    return !code.includes(check.value);
  }
  const regex = new RegExp(check.value, check.flags ?? '');
  if (check.kind === 'regex_match') {
    return regex.test(code);
  }
  return !regex.test(code);
}

/** Evaluates student code against Tandem's rule-backed static/behavior checks. */
export function evaluateExerciseCode(exercise: CodingExercise, code: string): EvaluationResult {
  const trimmed = code.trim();
  if (!trimmed) {
    return {
      passed: false,
      matchedRules: ['R-FRM-01'],
      failedChecks: [
        {
          id: 'empty-submission',
          label: 'Code submission is not empty',
          ruleId: 'R-FRM-01',
          feedback: 'Write or edit your solution before running the checker.',
        },
      ],
      passedChecks: [],
      feedbackSummary: 'Submission is empty. Add your code to run diagnostic checks.',
    };
  }

  const failedChecks: EvaluationResult['failedChecks'] = [];
  const passedChecks: EvaluationResult['passedChecks'] = [];
  const ruleSet = new Set<string>();

  for (const check of exercise.checks) {
    const ok = runCheck(code, check);
    if (ok) {
      passedChecks.push({ id: check.id, label: check.label });
    } else {
      failedChecks.push({
        id: check.id,
        label: check.label,
        ruleId: check.ruleId,
        feedback: check.feedbackOnFail,
      });
      ruleSet.add(check.ruleId);
    }
  }

  const passed = failedChecks.length === 0;
  const matchedRules = Array.from(ruleSet);
  const feedbackSummary = passed
    ? `All ${passedChecks.length} checks passed cleanly. No diagnostic errors detected.`
    : `${failedChecks.length} of ${exercise.checks.length} checks need attention (${matchedRules.join(', ')}). Focus on ${failedChecks[0].label}.`;

  return { passed, matchedRules, failedChecks, passedChecks, feedbackSummary };
}
