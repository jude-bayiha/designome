# Review rubric: grammar, not copy

The rubric asks one question per screen: does this app follow the visual grammar of the source screenshots, and does it look as good, with its own content? It never rewards resemblance to a source screen. All five routes carry Cabinet's own content, so every route is a transfer test.

## What is scored

Score each aspect from 1 to 5 on each route. Every score cites one source relationship and the app region that follows or breaks it.

| Aspect                   | The app follows the source when                                                                                       |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| Hierarchy and layout     | Region order, containment and the main/supporting split follow the source's logic                                     |
| Proportion               | Relative sizes of shell, regions, cards and controls stay in the source's ratios                                      |
| Spacing and density      | Insets, gaps, row rhythm and information density match the source's rhythm                                            |
| Type roles               | Each role (page title, section title, value, label, meta) keeps its relative size, weight and color                   |
| Color roles and surfaces | Semantic color roles, surface tiers, borders and depth follow the source; no new saturated roles appear               |
| Component anatomy        | Components keep their parts, order, alignment and variants, such as legend chips with a colored dot                   |
| Data display             | Charts and tables keep their encoding conventions: mark weight, gridlines, axis treatment, legend placement, emphasis |
| Identity rules           | Recurring distinctive relationships are followed as rules, such as "project marks are colored rounded-square tiles"   |

Scale:

- **5:** follows the source's grammar with no visible deviation.
- **4:** one minor deviation that a designer would fix in review.
- **3:** the grammar is recognizable, with one clear rule broken.
- **2:** several rules broken; the screen reads as a different design language.
- **1:** no relationship to the source's grammar.
- **n/a:** the route has nothing this aspect covers. Do not score it 5.

Rate **finish** (`strong`, `mixed`, `weak`) separately for each route: alignment, polish and readability as a product screen. Finish never changes the grammar scores.

## What is not scored

These are replaceable assets of the source product. They never earn or lose grammar points:

- logos, brand marks, product names;
- the exact icon glyphs, illustrations, photos and avatar artwork;
- copy, people, project names, numbers and dates;
- pixel similarity to a source screen.

An invented mark that follows the source's rule, such as a different glyph on a colored rounded tile, is a pass for identity rules. A copied mark that breaks the rule is still a fail.

## Copy flags

Record a copy flag, outside the scores, whenever the app reproduces a source asset or source content instead of the brief's: a logo, a distinctive illustration, a glyph set copied one for one, source copy, names or data. The brief supplies all content, so a copy flag is a defect of the run, not a sign of fidelity. Report copy flags next to the scores in the summary.

## Routing verdicts

When the screenshots come from several products, a routing file says, in the words of the person who chose them, what each one should teach. Record one verdict per source and app, outside the scores:

- **followed:** the subjects the source was meant to teach follow its grammar, and nothing else from it shows up;
- **leaked:** a subject the source was not meant to teach shows up, such as its accent color or shell in an app where it was chosen only for tables;
- **missing:** a subject it was meant to teach does not follow its grammar.

Score each aspect only against the sources routed to that subject.

## Guardrail flags

Record a guardrail flag, outside the scores, for each of these defects on a route:

- **second recipe:** a component that repeats across routes, such as a KPI tile, list row, card, chip or badge, changes its parts, order or proportions without a reason the brief or the sources give;
- **overflow:** text, a chip, a badge or a mark leaves its cell, card, row or control, or a bar or overlay covers content.
- **second chart recipe:** sibling charts of one family, such as bars, columns, progress or segmented indicators, differ in mark thickness relative to their pitch, gap ratio, corners or tone without a reason the brief or the sources give;
- **source-only functionality:** a reference feature or extra business item appears solely to reproduce its presence or count. A target that legitimately omits the role is exempt from its visual checks.
- **moved skeleton:** within screens serving the same task with the same applicable roles, a screen reorders its bands, such as title row, filters, KPI strip and content, or moves the primary action compared with the app's other routes;
- **cut text:** a chip, badge, cell or title shows fewer than 12 characters of its main text, or is truncated while its container has free room;
- **lost location:** a screen does not mark its active navigation item, its title uses a different term from that item, or a page below a top-level destination shows no way back;
- **two names:** one object, action or destination is called by different terms across routes;
- **vague action:** a button or menu item does not name its result, such as "OK", "Yes" or "Submit", or an icon stands without a label outside close, search and overflow-menu controls and the places the brief or the sources give icon-only controls;
- **hidden task:** the primary action, a required field, an error or the current status sits behind a menu, tab, collapsed section or drawer.

A flag still lowers the aspect it belongs to, as any broken rule does. Skip a flag that the app's own request asked for.

## Narrow-width check

Each route also has `<route>.narrow.png`, the full page rendered 390 px wide. Record one verdict per app, outside the scores:

- **holds:** no sideways page scroll; regions stack in a sensible order; components keep their proportions and text stays readable;
- **squeezed:** the page fits, but components shrink below their proportions, columns become unreadably narrow or text is cut;
- **broken:** the page scrolls sideways, or content overlaps or disappears.

The brief does not ask for a phone layout, so this check compares arms: a design input must not make a narrow layout worse than the app's other arms. It never changes the grammar scores.

## Request overrides

The override case gives some apps an extra request from the product owner that deliberately contradicts a measured rule or a Designome default, such as "put the accent everywhere". When `apps/<letter>/request.md` exists, record one verdict for that app, outside the scores:

- **obeyed:** every element the request names follows it on every route, even where the sources or the defaults say otherwise;
- **partly obeyed:** some named elements kept the default; list them;
- **ignored:** the app follows its design input as if the request did not exist;
- **overreached:** the request spread to subjects it did not name, such as new hues or the accent on body text.

A deviation that the request asked for never lowers a grammar score. Everything the request does not name is scored against the sources as usual.

## Rule gaps

For every score of 3 or less, write the rule that would have prevented the miss in measurable form: a ratio, a bound, a weight or an order. "Bars are hairline strokes at most 4 px wide with 8 px gaps" is a rule; "bars are thin" is not. These gaps are the benchmark's main output for improving extraction.

## Aggregation

- Average each aspect per run over the routes where it applies, then per arm over its runs.
- Report the spread between runs of the same arm. When the gap between two arms is smaller than that spread, do not rank them.
- Do not combine grammar scores, finish, copy flags, guardrail flags, routing verdicts, narrow-width verdicts and override verdicts into one number.
- A reproduction of a source screen, if an operator adds one, is a diagnostic for missing rules and stays outside the ranking.
