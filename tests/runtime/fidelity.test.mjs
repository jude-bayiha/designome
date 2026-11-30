import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { validateDesignDna } from '../../src/runtime/design-dna.mjs';
import { projectDocumentation } from '../../src/runtime/install.mjs';
import {
  evaluateFidelityConstraints,
  fidelityReadiness,
} from '../../src/runtime/fidelity.mjs';

const read = async (name) =>
  JSON.parse(
    await fs.readFile(new URL('../../' + name, import.meta.url), 'utf8'),
  );
const reference = () => read('examples/design-dna.fidelity.reference.json');
const ajv = new Ajv2020({ allErrors: true, strict: false });
addFormats(ajv);
const schema = ajv.compile(await read('schemas/design-dna.schema.json'));

test('complete coverage requires routed artifacts and no unresolved gaps in schema and runtime', async () => {
  const dna = await reference();
  assert.deepEqual(await validateDesignDna(dna, { requireFidelity: true }), []);
  assert.equal(schema(dna), true, JSON.stringify(schema.errors));
  const facet = dna.coverage.axes[0].facets[0];
  facet.coverageStatus = 'complete';
  facet.gaps = [];
  facet.artifactRefs = [];
  assert.equal(schema(dna), false);
  assert.match((await validateDesignDna(dna)).join('\n'), /artifactRefs/);
  facet.artifactRefs = [dna.tokens[0].id];
  dna.tokens[0].claim.conceptRefs = ['concept.typographic-system'];
  assert.match((await validateDesignDna(dna)).join('\n'), /routed to its axis/);
  facet.coverageStatus = 'partial';
  const domain = dna.coverage.uiDomains.find(
    (item) => item.applicability === 'detected',
  );
  domain.coverageStatus = 'complete';
  domain.artifactRefs = [];
  domain.gaps = [];
  assert.equal(schema(dna), false);
  assert.match((await validateDesignDna(dna)).join('\n'), /artifactRefs/);
  domain.artifactRefs = [dna.tokens[0].id];
  dna.tokens[0].claim.uiDomainRefs = [];
  assert.match(
    (await validateDesignDna(dna)).join('\n'),
    /routed to its domain/,
  );
  domain.gaps = ['A visible relationship is still unresolved.'];
  assert.equal(schema(dna), false);
});

test('coverage distinguishes supported partial facets from true unknowns', async () => {
  const dna = await reference();
  const unknownFacet = dna.coverage.axes
    .flatMap((axis) => axis.facets)
    .find((facet) => facet.coverageStatus === 'unknown');
  assert.ok(unknownFacet);
  unknownFacet.evidenceRefs = [dna.evidence[0].id];
  assert.equal(schema(dna), false);
  assert.match(
    (await validateDesignDna(dna)).join('\n'),
    /classify visible supported content as partial/,
  );

  unknownFacet.coverageStatus = 'partial';
  unknownFacet.epistemicStatus = 'observed';
  unknownFacet.evidenceRefs = [];
  unknownFacet.artifactRefs = [];
  assert.equal(schema(dna), false);
  assert.match(
    (await validateDesignDna(dna)).join('\n'),
    /partial coverage requires supported content/,
  );
});

test('new extractions require independent assertions without promoting legacy behavior', async () => {
  const dna = await reference();
  const state = dna.componentPatterns[0].states[0];
  delete state.assertions.behavior;
  assert.equal(schema(dna), false);
  assert.match((await validateDesignDna(dna)).join('\n'), /assertions/);
  const legacy = await read('examples/design-dna.reference-v0.3.json');
  assert.deepEqual(await validateDesignDna(legacy), []);
  assert.match(
    (await validateDesignDna(legacy, { requireFidelity: true })).join('\n'),
    /new extraction requires/,
  );
  const docs = await projectDocumentation(legacy);
  assert.match(docs.get('components/states.md'), /unknown.*Legacy note/);
  assert.equal(fidelityReadiness(legacy).visualFidelity, 'not-established');
});

test('assertions retain exact statements, evidence routing and separate acceptance', async () => {
  const dna = await reference();
  dna.rules[0].assertions.requirements[0].statement =
    'Different from the legacy mirror';
  assert.match(
    (await validateDesignDna(dna)).join('\n'),
    /differs from its entry/,
  );
  dna.rules[0].assertions.requirements[0].statement =
    dna.rules[0].requirements[0];
  const claim = dna.componentPatterns[0].states[0].assertions.behavior;
  claim.epistemicStatus = 'observed';
  claim.evidenceRefs = [];
  assert.match((await validateDesignDna(dna)).join('\n'), /evidenceRefs/);
  claim.epistemicStatus = 'proposed';
  const constraint = dna.fidelity.constraints[0];
  constraint.acceptance = {
    status: 'accepted',
    basis: 'Reviewed synthetic calibration for this test only.',
  };
  assert.deepEqual(await validateDesignDna(dna), []);
  assert.equal(constraint.claim.epistemicStatus, 'proposed');
  constraint.claim.epistemicStatus = 'unknown';
  assert.match(
    (await validateDesignDna(dna)).join('\n'),
    /unknown constraints cannot be accepted/,
  );
  delete dna.fidelity;
  assert.match(
    (await validateDesignDna(dna)).join('\n'),
    /assertions require a declared contract/,
  );
});

test('documentation preserves relationships, dependent recipes and field provenance', async () => {
  const dna = await reference();
  const metric = dna.tokens.find((t) => t.id === 'token.type.metric-hierarchy');
  const spacing = dna.tokens.find((t) => t.id === 'token.spacing-rhythm');
  const expression =
    'Value-to-context distance stays below peer-to-peer metric distance.';
  metric.relationships.push({
    kind: 'pair',
    targetRef: spacing.id,
    expression,
  });
  const docs = await projectDocumentation(dna);
  const recipe = docs.get('patterns/stats-and-kpis.md');
  assert.ok(recipe, 'Domain recipe exists');
  const dossier = [...docs.values()].join('\n');
  for (const text of [
    expression,
    spacing.claim.statement,
    dna.componentPatterns[0].purpose,
    dna.rules[0].rationale,
    'Candidate metric-to-label size ratio',
    'programmaticState',
    'Validation status',
    'Conditions',
    'Differences',
  ])
    assert.ok(dossier.includes(text), text);
  for (const item of [spacing, dna.rules[0], dna.componentPatterns[0]])
    assert.match(recipe, new RegExp(`\`${item.id}\`.*Full contract: \\[`));
  assert.match(recipe, /Candidate metric-to-label size ratio/);
  assert.equal(docs.size, 52);
  assert.match(docs.get('governance/calibration.md'), /Acceptance: `pending`/);
  assert.equal(fidelityReadiness(dna).status, 'ready-for-benchmark');
  assert.equal(fidelityReadiness(dna).visualFidelity, 'not-established');
});

test('domain recipes include cross-domain token and component dependencies without repeating cycles', async () => {
  const dna = await reference();
  const directToken = structuredClone(dna.tokens[0]);
  directToken.id = 'token.test.direct-dependency';
  directToken.name = 'Direct dependency token';
  directToken.claim.uiDomainRefs = [];
  const transitiveToken = structuredClone(directToken);
  transitiveToken.id = 'token.test.transitive-dependency';
  transitiveToken.name = 'Transitive dependency token';
  transitiveToken.relationships = [
    { kind: 'pair', targetRef: directToken.id, expression: 'A test cycle.' },
  ];
  const component = structuredClone(dna.componentPatterns[0]);
  component.id = 'component.test.cross-domain';
  component.name = 'Cross-domain support component';
  component.uiDomainRefs = [
    dna.coverage.uiDomains.find((d) => d.domainRef !== 'domain.stats-kpis')
      .domainRef,
  ];
  component.claim.uiDomainRefs = component.uiDomainRefs;
  component.tokenRefs = [transitiveToken.id];
  component.ruleRefs = [dna.rules[0].id];
  dna.rules[0].dependsOn.push(directToken.id, component.id);
  dna.tokens.push(directToken, transitiveToken);
  dna.componentPatterns.push(component);
  const docs = await projectDocumentation(dna);
  const recipe = docs.get('patterns/stats-and-kpis.md');
  for (const id of [directToken.id, transitiveToken.id, component.id])
    assert.equal(recipe.split(`\`${id}\``).length - 1, 1, id);
});

test('the dossier renders every artifact in full once and links it elsewhere', async () => {
  const dna = await reference();
  const docs = await projectDocumentation(dna);
  const count = (marker) =>
    [...docs.values()].reduce(
      (total, text) => total + text.split(marker).length - 1,
      0,
    );
  for (const token of dna.tokens)
    assert.equal(count(`Token ID: \`${token.id}\``), 1, token.id);
  for (const rule of dna.rules)
    assert.equal(count(`Rule ID: \`${rule.id}\``), 1, rule.id);
  for (const quality of dna.fidelity.qualities)
    assert.equal(count(`Quality ID: \`${quality.id}\``), 1, quality.id);
  assert.ok(docs.get('governance/rules.md').includes(dna.rules[0].rationale));
  for (const [file, text] of docs)
    for (const [, target] of text.matchAll(/\]\(([^)#]+\.md)\)/g)) {
      const resolved = path.posix.normalize(
        path.posix.join(path.posix.dirname(file), target),
      );
      assert.ok(docs.has(resolved), `${file} links ${target}`);
    }
});

test('calibration evaluates ratios and tolerance while preserving proposals and missing evidence', async () => {
  const dna = await reference();
  const observations = [
    { target: 'metric-value', property: 'font-size', unit: 'px', value: 28 },
    { target: 'metric-label', property: 'font-size', unit: 'px', value: 14 },
  ];
  assert.equal(
    evaluateFidelityConstraints(dna, observations)[0].result,
    'passed',
  );
  observations[0].value = 40;
  const failed = evaluateFidelityConstraints(dna, observations)[0];
  assert.equal(failed.result, 'failed');
  assert.equal(failed.disposition, 'calibration');
  assert.equal(failed.epistemicStatus, 'proposed');
  observations[1].unit = 'rem';
  assert.equal(
    evaluateFidelityConstraints(dna, observations)[0].result,
    'incomplete',
  );
  assert.equal(evaluateFidelityConstraints(dna, [])[0].result, 'incomplete');
  assert.throws(
    () => evaluateFidelityConstraints(dna, [observations[0], observations[0]]),
    /Duplicate/,
  );
  assert.throws(
    () => evaluateFidelityConstraints(dna, [{ value: NaN }]),
    /Invalid/,
  );
  dna.fidelity.constraints[0].acceptance.status = 'accepted';
  assert.equal(
    evaluateFidelityConstraints(dna, [])[0].disposition,
    'requirement',
  );
});

test('the dossier README is a compact brief that names every accepted artifact', async () => {
  const dna = await reference();
  const docs = await projectDocumentation(dna);
  const brief = docs.get('README.md');
  assert.match(brief, /^# Design brief: /u);
  for (const token of dna.tokens) assert.ok(brief.includes(token.id), token.id);
  for (const rule of dna.rules) assert.ok(brief.includes(rule.name), rule.id);
  for (const component of dna.componentPatterns)
    assert.ok(brief.includes(`### ${component.name}`), component.id);
  for (const quality of dna.fidelity.qualities)
    assert.ok(brief.includes(quality.name), quality.id);
  for (const constraint of dna.fidelity.constraints)
    assert.ok(brief.includes(constraint.name), constraint.id);
  for (const unknown of dna.unknowns)
    assert.ok(brief.includes(unknown.question), unknown.id);
  // Every other projected file stays reachable from the brief.
  for (const path of docs.keys())
    if (path !== 'README.md') assert.ok(brief.includes(`(./${path})`), path);
  // Statuses stay explicit; confidence details stay in topic files.
  assert.match(brief, /`proposed`/u);
  assert.doesNotMatch(brief, /Confidence: /u);
  // The screenshot regions behind each entry travel with the brief.
  assert.match(brief, /## What the screenshots show/u);
  for (const entry of dna.evidence) {
    assert.ok(brief.includes(`\`${entry.id}\``), entry.id);
    assert.ok(brief.includes(entry.visibleSummary), entry.id);
  }
  assert.ok(
    brief.indexOf('## What the screenshots show') < brief.indexOf('## Tokens'),
  );
  for (const rule of dna.rules) {
    for (const exception of rule.claim.exceptions)
      assert.ok(brief.includes(exception), rule.id);
    if (rule.claim.evidenceRefs.length)
      assert.ok(
        brief.includes(`Seen in: \`${rule.claim.evidenceRefs[0]}\``),
        rule.id,
      );
  }
  // Presentation material is not design, and the typeface never falls back to the browser default.
  assert.match(
    brief,
    /backdrop, padding, frame or drop shadow, is not part of the design/u,
  );
  assert.ok(brief.includes('The typeface follows the observed character.'));
  assert.ok(brief.includes('locally loaded Rethink Sans Variable'));
  assert.ok(brief.includes('`0.9375rem` (15 CSS pixels'));
  assert.ok(brief.includes('Keep mobile form controls at 16 CSS pixels'));
  for (const guardrail of [
    'A measured ratio is never capped away.',
    'Faint cues are built, not dropped.',
    'Size panels to useful content.',
    'Finish pass before delivery.',
  ])
    assert.ok(brief.includes(guardrail), guardrail);
  // The brief is self-sufficient: token relationships travel with it.
  for (const token of dna.tokens)
    for (const relation of token.relationships ?? [])
      assert.ok(brief.includes(relation.expression.trim()), token.id);
  assert.match(brief, /This brief carries every measure/u); // The person's request outranks measured rules, which outrank product defaults.
  const precedence = brief.indexOf('## Precedence, guardrails and budgets');
  assert.ok(precedence > 0 && precedence < brief.indexOf('## Tokens'));
  assert.match(brief, /1\. The person's explicit request/u);
  assert.match(brief, /3\. The Designome defaults below, only where/u);
  // Detail guardrails keep sibling charts, screen bands and slots consistent.
  for (const guardrail of [
    'One recipe per chart family.',
    'Prioritize by task.',
    'Proportions hold at every width.',
  ])
    assert.ok(brief.includes(guardrail), guardrail);
  assert.match(brief, /the need its purpose names/u);
  // Interaction guardrails and budget defaults cover location, terms,
  // action labels, disclosure and navigation size.
  for (const guardrail of [
    'Location is always visible.',
    'One name per thing.',
    'Actions name their result.',
    'Disclosure never hides the task.',
  ])
    assert.ok(brief.includes(guardrail), guardrail);
  for (const budget of ['Actions:', 'Navigation:', 'Disclosure:', 'Labels:'])
    assert.ok(brief.includes(`- **${budget}**`), budget);
  const total = [...docs.values()].reduce((sum, text) => sum + text.length, 0);
  assert.ok(brief.length * 10 < total, `${brief.length} of ${total}`);
});
