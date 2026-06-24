/**
 * BFHL Tree Analyzer — Frontend Logic
 * Chitkara Full Stack Engineering Challenge – Round 1
 */

'use strict';

// ─── Constants ────────────────────────────────────────────────────────────────
const API_URL = '/bfhl';

const EXAMPLE_INPUT = [
  'A->B', 'A->C', 'B->D', 'C->E', 'E->F',
  'X->Y', 'Y->Z', 'Z->X',
  'P->Q', 'Q->R',
  'G->H', 'G->H', 'G->I',
  'hello', '1->2', 'A->',
].join('\n');

// ─── DOM References ───────────────────────────────────────────────────────────
const $ = id => document.getElementById(id);

const nodeInput        = $('nodeInput');
const submitBtn        = $('submitBtn');
const loadingSection   = $('loadingSection');
const errorSection     = $('errorSection');
const errorMessage     = $('errorMessage');
const resultsSection   = $('resultsSection');

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Parse textarea/comma-separated input into an array of strings */
function parseInput(raw) {
  return raw
    .split(/[\n,]+/)
    .map(s => s.trim())
    .filter(s => s.length > 0);
}

/** Show one section, hide the others */
function showState(state) {
  loadingSection.classList.toggle('hidden', state !== 'loading');
  errorSection.classList.toggle('hidden',   state !== 'error');
  resultsSection.classList.toggle('hidden', state !== 'results');
}

/** Display an error message */
function showError(msg) {
  errorMessage.textContent = msg;
  showState('error');
}

// ─── Tree Renderer ────────────────────────────────────────────────────────────

/**
 * Recursively build an HTML tree from a nested object.
 * @param {string}  key      - current node key
 * @param {object}  children - sub-tree object
 * @param {boolean} isRoot   - true if top-level node
 * @returns {string} HTML string
 */
function renderTreeNode(key, children, isRoot = false) {
  const childKeys = Object.keys(children);
  const circleClass = isRoot ? 'tree-node-circle root-circle' : 'tree-node-circle';

  const inner = childKeys.length > 0
    ? `<ul class="tree-ul">${childKeys.map(k => renderTreeNode(k, children[k])).join('')}</ul>`
    : '';

  return `
    <li class="tree-li">
      <span class="tree-node-btn">
        <span class="${circleClass}">${key}</span>
      </span>
      ${inner}
    </li>`;
}

/** Render a full hierarchy object into a card */
function renderHierarchyCard(h, index) {
  const card = document.createElement('div');
  card.className = 'tree-card' + (h.has_cycle ? ' is-cycle' : '');
  card.style.animationDelay = `${index * 60}ms`;

  const headerRight = h.has_cycle
    ? `<span class="cycle-badge">♻ cycle</span>`
    : `<span class="depth-badge">depth ${h.depth}</span>`;

  const rootNodeClass = h.has_cycle ? 'tree-root-node cycle-node' : 'tree-root-node';

  let vizHTML;
  if (h.has_cycle) {
    vizHTML = `
      <div class="cycle-message">
        <span class="cycle-emoji">🔄</span>
        <span>Cyclic structure detected &mdash; no acyclic tree representation available.</span>
      </div>`;
  } else {
    const rootKey = Object.keys(h.tree)[0];
    const rootChildren = h.tree[rootKey] || {};
    vizHTML = `
      <div class="tree-viz">
        <ul class="tree-ul">
          ${renderTreeNode(rootKey, rootChildren, true)}
        </ul>
      </div>`;
  }

  card.innerHTML = `
    <div class="tree-card-header">
      <span class="tree-root-label">
        <span class="${rootNodeClass}">${h.root}</span>
        Root: <strong>${h.root}</strong>
      </span>
      ${headerRight}
    </div>
    ${vizHTML}
  `;

  return card;
}

// ─── Result Renderer ──────────────────────────────────────────────────────────

function renderResults(data) {
  // User identity
  $('userId').textContent      = data.user_id;
  $('emailId').textContent     = data.email_id;
  $('rollNumber').textContent  = data.college_roll_number;

  // Summary stats
  $('totalTrees').textContent  = data.summary.total_trees;
  $('totalCycles').textContent = data.summary.total_cycles;
  $('largestTree').textContent = data.summary.largest_tree_root ?? '—';

  // Hierarchies
  const grid = $('hierarchiesGrid');
  grid.innerHTML = '';
  if (data.hierarchies.length === 0) {
    grid.innerHTML = '<p class="empty-msg">No hierarchies found.</p>';
  } else {
    data.hierarchies.forEach((h, i) => {
      grid.appendChild(renderHierarchyCard(h, i));
    });
  }
  $('hierarchyCount').textContent = data.hierarchies.length;

  // Invalid entries
  const invalidContainer = $('invalidEntries');
  invalidContainer.innerHTML = '';
  if (data.invalid_entries.length === 0) {
    invalidContainer.innerHTML = '<span class="empty-msg">None</span>';
  } else {
    data.invalid_entries.forEach(e => {
      const span = document.createElement('span');
      span.className = 'entry-badge invalid';
      span.textContent = e === '' ? '(empty)' : e;
      invalidContainer.appendChild(span);
    });
  }
  $('invalidCount').textContent = data.invalid_entries.length;

  // Duplicates
  const dupContainer = $('duplicateEdges');
  dupContainer.innerHTML = '';
  if (data.duplicate_edges.length === 0) {
    dupContainer.innerHTML = '<span class="empty-msg">None</span>';
  } else {
    data.duplicate_edges.forEach(e => {
      const span = document.createElement('span');
      span.className = 'entry-badge duplicate';
      span.textContent = e;
      dupContainer.appendChild(span);
    });
  }
  $('duplicateCount').textContent = data.duplicate_edges.length;

  // Raw JSON
  $('rawResponse').textContent = JSON.stringify(data, null, 2);

  showState('results');
}

// ─── API Call ─────────────────────────────────────────────────────────────────

async function submitData() {
  const raw = nodeInput.value;
  if (!raw.trim()) {
    showError('Please enter at least one node edge before submitting.');
    return;
  }

  const payload = parseInput(raw);

  // Reset UI
  showState('loading');
  submitBtn.disabled = true;

  try {
    const res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: payload }),
    });

    const json = await res.json();

    if (!res.ok) {
      showError(json.error || `Server returned ${res.status}`);
    } else {
      renderResults(json);
    }
  } catch (err) {
    showError(`Network error: ${err.message}. Is the server running?`);
  } finally {
    submitBtn.disabled = false;
  }
}

// ─── Utility Actions ──────────────────────────────────────────────────────────

function loadExample() {
  nodeInput.value = EXAMPLE_INPUT;
  // Smooth focus
  nodeInput.focus();
  nodeInput.setSelectionRange(0, 0);
  // Hide stale results
  showState('idle');
  resultsSection.classList.add('hidden');
  errorSection.classList.add('hidden');
  loadingSection.classList.add('hidden');
}

function clearAll() {
  nodeInput.value = '';
  resultsSection.classList.add('hidden');
  errorSection.classList.add('hidden');
  loadingSection.classList.add('hidden');
  nodeInput.focus();
}

function copyJson() {
  const text = $('rawResponse').textContent;
  navigator.clipboard.writeText(text).then(() => {
    const btn = $('copyBtn');
    const orig = btn.textContent;
    btn.textContent = '✓ Copied!';
    setTimeout(() => { btn.textContent = orig; }, 1800);
  }).catch(() => {
    // Fallback for non-HTTPS or no clipboard API
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
  });
}

// ─── Keyboard Shortcut ────────────────────────────────────────────────────────
nodeInput.addEventListener('keydown', e => {
  // Ctrl+Enter / Cmd+Enter → submit
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
    e.preventDefault();
    submitData();
  }
});
