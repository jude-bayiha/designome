// This module travels with the installed UI skill. All inputs come from the
// accepted installation, except the host's explicit task selectors.
import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';

export const digest = (bytes) =>
  createHash('sha256').update(bytes).digest('hex');

function check(condition, reason) {
  if (!condition) throw new Error(reason);
}

function selectors(values) {
  return (
    Array.isArray(values) &&
    values.length > 0 &&
    values.every((v) => typeof v === 'string' && v.trim()) &&
    new Set(values).size === values.length
  );
}

function fields(value, keys) {
  return (
    value &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    Object.keys(value).every((key) => keys.includes(key))
  );
}

function taskRoots(scope, graph) {
  check(
    fields(scope, ['components', 'ruleRefs']) &&
      Array.isArray(scope.components) &&
      scope.components.length &&
      (scope.ruleRefs === undefined || selectors(scope.ruleRefs)),
    'Invalid task scope',
  );
  const roots = new Map();
  for (const entry of scope.components) {
    check(
      fields(entry, ['id', 'states']) &&
        !roots.has(entry.id) &&
        graph.get(entry.id)?.kind === 'component',
      'Unknown or repeated component',
    );
    const { item } = graph.get(entry.id);
    const names = new Set(item.states.map((state) => state.name));
    check(
      names.size === item.states.length &&
        (entry.states === undefined ||
          (selectors(entry.states) &&
            entry.states.every((name) => names.has(name)))),
      'Unknown or ambiguous state',
    );
    roots.set(entry.id, entry.states);
  }
  for (const id of scope.ruleRefs ?? [])
    check(graph.get(id)?.kind === 'rule', 'Unknown rule selector');
  return roots;
}

// Nested part, variant, state and field assertions have independent evidence.
function evidenceRefs(value, refs = new Set()) {
  if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) {
      if (key === 'evidenceRefs') {
        for (const id of child) refs.add(id);
      } else evidenceRefs(child, refs);
    }
  }
  return refs;
}

function graphOf(dna) {
  check(
    dna.status === 'accepted' &&
      dna.schemaVersion === '0.3.0' &&
      !Object.keys(dna.extensions ?? {}).length,
    'Unsupported or unaccepted DNA',
  );
  const graph = new Map();
  const groups = {
    component: dna.componentPatterns,
    rule: dna.rules,
    token: dna.tokens,
    quality: dna.fidelity?.qualities ?? [],
    constraint: dna.fidelity?.constraints ?? [],
    evidence: dna.evidence,
    source: dna.sources,
  };
  for (const [kind, items] of Object.entries(groups)) {
    for (const item of items) {
      check(item.id && !graph.has(item.id), 'Ambiguous DNA ID');
      graph.set(item.id, { kind, item, links: [], reverse: [] });
    }
  }
  for (const [id, node] of graph) {
    const { kind, item } = node;
    function link(target, relation, ...types) {
      const other = graph.get(target);
      check(other && types.includes(other.kind), 'Unresolved ' + relation);
      node.links.push({ target, relation });
      // Requirements can point back to the selected item. Relations between
      // tokens constrain both ends, even when only one token declares them.
      // Sharing a consumer, region or source never imports its other users.
      if (
        relation === 'appliesTo' ||
        (kind === 'rule' && relation === 'dependsOn') ||
        (kind === 'token' && other.kind === 'token')
      )
        other.reverse.push(id);
    }
    if (kind === 'rule' || kind === 'token') {
      // appliesTo is free text. Only an exact canonical component ID is a link.
      for (const ref of item.appliesTo)
        if (graph.get(ref)?.kind === 'component')
          link(ref, 'appliesTo', 'component');
    }
    if (kind === 'component') {
      for (const ref of item.ruleRefs) link(ref, 'ruleRefs', 'rule');
      const tokens = new Set([
        ...item.tokenRefs,
        ...item.anatomy.flatMap((p) => p.tokenRefs),
      ]);
      for (const ref of tokens) link(ref, 'tokenRefs', 'token');
    }
    if (kind === 'rule') {
      for (const ref of item.dependsOn)
        link(ref, 'dependsOn', 'component', 'rule', 'token');
    }
    if (kind === 'token') {
      for (const rel of item.relationships) {
        if (rel.targetRef !== undefined) link(rel.targetRef, rel.kind, 'token');
      }
    }
    if (kind === 'constraint' || kind === 'quality') {
      for (const ref of item.artifactRefs)
        link(ref, 'artifactRefs', 'component', 'rule', 'token');
    }
    if (kind === 'evidence') link(item.sourceRef, 'sourceRef', 'source');
    for (const ref of evidenceRefs(item)) link(ref, 'evidenceRefs', 'evidence');
  }
  for (const id of dna.motion.rules)
    check(graph.get(id)?.kind === 'rule', 'Unresolved motion rule');
  return graph;
}

export function graphify(dna, binding) {
  const nodes = [],
    links = [];
  const addNode = (id, label, kind) =>
    nodes.push({
      id,
      label,
      kind,
      file_type: 'document',
      source_file: '.designome/design-dna.json',
    });
  for (const [id, { kind, item, links: edges }] of graphOf(dna)) {
    addNode(id, item.name ?? item.region ?? id, kind);
    for (const edge of edges) links.push({ source: id, ...edge });
    if (kind === 'component') {
      for (const [i, state] of item.states.entries()) {
        const stateId = id + '#states/' + i;
        addNode(stateId, state.name, 'state');
        links.push({ source: id, target: stateId, relation: 'states' });
        for (const target of evidenceRefs(state))
          links.push({ source: stateId, target, relation: 'evidenceRefs' });
      }
    }
  }
  return { directed: true, multigraph: true, graph: binding, nodes, links };
}

function componentForTask(item, names) {
  if (!names) return item;
  const states = [],
    otherStates = [];
  for (const state of item.states) {
    if (names.includes(state.name) || state.epistemicStatus === 'unknown')
      states.push(state);
    else
      otherStates.push({
        name: state.name,
        epistemicStatus: state.epistemicStatus,
      });
  }
  return otherStates.length ? { ...item, states, otherStates } : item;
}

// Keep the entire applicability and assertion context in the global index.
// Its entries are a discovery surface. Adding a rule to scope loads its full
// rationale, dependencies, validation cases and failure modes.
function indexEntry(rule) {
  const {
    id,
    name,
    strength,
    category,
    appliesTo,
    claim,
    requirements,
    assertions,
  } = rule;
  return {
    id,
    name,
    strength,
    category,
    appliesTo,
    claim,
    requirements,
    assertions,
    indexOnly: true,
  };
}

export function projectBrief(dna, scope) {
  const graph = graphOf(dna);
  const roots = taskRoots(scope, graph);
  const selected = new Set([
    ...roots.keys(),
    ...(scope.ruleRefs ?? []),
    ...dna.motion.rules,
  ]);
  const domains = new Set();
  for (const id of roots.keys()) {
    const { item } = graph.get(id);
    for (const ref of [...item.uiDomainRefs, ...item.claim.uiDomainRefs])
      domains.add(ref);
  }
  // Match only the task's original domains. Dependencies cannot recursively
  // introduce unrelated domains through a multi-purpose component.
  for (const item of [...dna.rules, ...dna.tokens]) {
    const refs = item.claim.uiDomainRefs;
    if (!refs.length || refs.some((ref) => domains.has(ref)))
      selected.add(item.id);
  }
  // Set iteration visits new entries in insertion order and terminates on cycles.
  for (const id of selected) {
    const { links, reverse } = graph.get(id);
    for (const { target, relation } of links)
      if (relation !== 'evidenceRefs' && relation !== 'appliesTo')
        selected.add(target);
    for (const ref of reverse) selected.add(ref);
  }
  const included = (item) => selected.has(item.id);
  const contracts = {
    fidelity: dna.fidelity,
    motion: dna.motion,
    unknowns: dna.unknowns,
    rules: dna.rules.map((item) => (included(item) ? item : indexEntry(item))),
    tokens: dna.tokens.filter(included),
    components: dna.componentPatterns
      .filter(included)
      .map((item) => componentForTask(item, roots.get(item.id))),
  };
  // An unrelated index entry carries its original IDs, but materializing
  // every cited region here would pull an entire dossier into a small task.
  const refs = evidenceRefs({
    ...contracts,
    rules: dna.rules.filter(included),
  });
  const evidence = dna.evidence.filter((item) => refs.has(item.id));
  const sources = new Set(evidence.map((item) => item.sourceRef));
  return {
    ...contracts,
    evidence,
    sources: dna.sources
      .filter((item) => sources.has(item.id))
      .map(({ id, contentHash, dimensions, limitations, directive }) => ({
        id,
        contentHash,
        dimensions,
        limitations,
        directive,
      })),
  };
}

// Check the selected contracts against canonical records, independently of the
// graph walk. In particular, a valid checksum is insufficient for coverage.
export function checkCoverage(dna, scope, view) {
  check(
    isDeepStrictEqual(view.fidelity, dna.fidelity) &&
      isDeepStrictEqual(view.motion, dna.motion) &&
      isDeepStrictEqual(view.unknowns, dna.unknowns),
    'Missing global requirements',
  );
  const components = new Map(view.components.map((c) => [c.id, c]));
  const tokens = new Set(view.tokens.map((t) => t.id));
  const rules = new Set(
    view.rules.filter((r) => !r.indexOnly).map((r) => r.id),
  );
  const selected = (id) =>
    components.has(id) || rules.has(id) || tokens.has(id);
  const domains = new Set();
  for (const { id, states } of scope.components) {
    const component = components.get(id);
    check(
      component &&
        (!states ||
          states.every((name) =>
            component.states.some((s) => s.name === name),
          )),
      'Missing task state or component',
    );
    for (const ref of [
      ...component.uiDomainRefs,
      ...component.claim.uiDomainRefs,
    ])
      domains.add(ref);
  }
  check(
    [...(scope.ruleRefs ?? []), ...dna.motion.rules].every((id) =>
      rules.has(id),
    ),
    'Missing rule',
  );
  for (const item of [...dna.tokens, ...dna.rules]) {
    const refs = item.claim.uiDomainRefs;
    if (
      !refs.length ||
      refs.some((ref) => domains.has(ref)) ||
      item.appliesTo.some((id) => components.has(id))
    )
      check(selected(item.id), 'Missing global or domain contract');
  }
  for (const component of dna.componentPatterns) {
    if (!components.has(component.id)) continue;
    const requested = scope.components.find(
      (entry) => entry.id === component.id,
    )?.states;
    const expectedStates = component.states.filter(
      (state) =>
        !requested ||
        requested.includes(state.name) ||
        state.epistemicStatus === 'unknown',
    );
    const { otherStates, ...actual } = components.get(component.id);
    check(
      isDeepStrictEqual(actual, { ...component, states: expectedStates }),
      'Missing or altered component detail',
    );
    check(
      [
        ...component.ruleRefs,
        ...component.tokenRefs,
        ...component.anatomy.flatMap((p) => p.tokenRefs),
      ].every(selected),
      'Missing component dependency',
    );
  }
  check(view.rules.length === dna.rules.length, 'Incomplete rule index');
  for (const [i, rule] of dna.rules.entries()) {
    const entry = view.rules[i];
    check(
      isDeepStrictEqual(entry, entry.indexOnly ? indexEntry(rule) : rule),
      'Incomplete requirement index',
    );
    for (const ref of rule.dependsOn)
      check(rules.has(rule.id) === selected(ref), 'Missing rule dependency');
  }
  check(
    isDeepStrictEqual(
      view.tokens,
      dna.tokens.filter((t) => tokens.has(t.id)),
    ),
    'Missing token details',
  );
  for (const token of dna.tokens)
    for (const { targetRef } of token.relationships)
      if (targetRef)
        check(
          tokens.has(token.id) === tokens.has(targetRef),
          'Missing token relationship',
        );
  const evidence = new Set(view.evidence.map((item) => item.id));
  const sources = new Set(view.sources.map((item) => item.id));
  for (const ref of evidenceRefs({
    ...view,
    rules: view.rules.filter((rule) => !rule.indexOnly),
  }))
    check(evidence.has(ref), 'Missing evidence');
  for (const item of view.evidence)
    check(sources.has(item.sourceRef), 'Missing provenance');
}

// Intern the generation context, never just the statement or parent status.
// Repeated assertion text already lives in its corresponding field.
function compact({ sources, evidence, unknowns, ...view }) {
  const contexts = [],
    ids = new Map();
  function encode(value, mirror) {
    if (Array.isArray(value))
      return value.map((v, i) => encode(v, mirror?.[i]));
    if (!value || typeof value !== 'object') return value;
    if (value.statement !== undefined && value.epistemicStatus) {
      const {
        statement,
        epistemicStatus,
        scope,
        exceptions,
        evidenceRefs,
        confidence,
        validation,
      } = value;
      // As in the full brief, routing and validation procedures live in the dossier.
      const context = {
        epistemicStatus,
        scope,
        exceptions,
        evidenceRefs,
        confidence,
        validation: validation.status,
      };
      const key = JSON.stringify(context);
      if (!ids.has(key)) ids.set(key, contexts.push(context) - 1);
      const via = ids.get(key);
      return statement === mirror ? via : { statement, via };
    }
    return Object.fromEntries(
      Object.entries(value).map(([key, child]) => [
        key,
        encode(child, key === 'assertions' ? value : mirror?.[key]),
      ]),
    );
  }
  const records = encode(view);
  records.sources = sources;
  records.evidence = evidence.map(
    ({ conceptRefs, uiDomainRefs, ...item }) => item,
  );
  records.unknowns = unknowns.map(
    ({ axisRefs, conceptRefs, uiDomainRefs, ...item }) => item,
  );
  return { records, contexts };
}

export function renderTaskBrief({ dna, scope, binding, guidance, directory }) {
  const view = projectBrief(dna, scope);
  checkCoverage(dna, scope, view);
  const { records, contexts } = compact(view);
  const section = (name, items) => [
    '## ' + name,
    '',
    ...items.map((item) => JSON.stringify(item)),
    '',
  ];
  const fragments = new Set();
  const text = [
    '# Verified task brief: ' + dna.name,
    '',
    JSON.stringify({
      ...binding,
      scope,
      fidelityReadiness: guidance.fidelityStatus,
    }),
    '',
    'Read completely. The full accepted DNA governs. Use only the named task scope. For an applicable indexOnly rule, other state or omitted recipe, expand the scope and reverify or read the full brief before implementing. Evidence for index-only entries loads on expansion. Keep the complete UI reviews and canonical audit.',
    'Each via or numeric assertion points to a zero-based claim context for that exact field or array entry. Preserve scope, exceptions and evidence. Never inherit behavior from appearance. Fields without independent assertions are unknown. Proposed means unobserved. Do not invent unknowns.',
    '',
    guidance.guardrails,
    ...section(
      'Claim contexts',
      contexts.map((context, via) => ({ via, ...context })),
    ),
    ...section(
      'Global qualities, calibration and motion',
      [records.fidelity, records.motion].filter(Boolean),
    ),
    ...section('Unknowns', records.unknowns),
    ...section('All requirements and applicable rule details', records.rules),
    ...section('Tokens', records.tokens),
    ...section('Components', records.components),
    '## What the screenshots show',
    '',
    guidance.evidenceGuidance,
    ...section('Sources', records.sources),
    ...section(
      'Evidence',
      records.evidence.map((item) => {
        const fragment = guidance.fragments[item.id];
        check(
          Boolean(fragment) === Boolean(item.crop),
          'Missing or unapproved fragment',
        );
        if (fragment) fragments.add(fragment);
        return fragment
          ? { ...item, fragment: directory + '/' + fragment }
          : item;
      }),
    ),
  ].join('\n');
  return { text, fragments };
}
