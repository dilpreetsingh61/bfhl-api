/**
 * BFHL Tree Analyzer - Express Backend
 * Chitkara Full Stack Engineering Challenge - Round 1
 * Author: Dilpreet Singh | 2310991566
 */

const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();

// ─── Identity Config ──────────────────────────────────────────────────────────
const USER_ID = 'dilpreetsingh_26032004';
const EMAIL_ID = 'dilpreet1566.be23@chitkara.edu.in';
const COLLEGE_ROLL_NUMBER = '2310991566';

// ─── Middleware ───────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ─── Core Processing Logic ────────────────────────────────────────────────────

/**
 * Validate a single edge string (after trimming).
 * Valid format: single uppercase letter -> single uppercase letter, no self-loop.
 */
function isValidEdge(trimmed) {
  return /^[A-Z]->[A-Z]$/.test(trimmed);
}

/**
 * Main data processor.
 * @param {string[]} data - array of node strings
 * @returns {object} - structured response
 */
function processData(data) {
  if (!Array.isArray(data)) {
    throw new Error('data must be an array of strings');
  }

  // ── Step 1: Categorise entries ──────────────────────────────────────────────
  const validEdges = [];        // valid, non-duplicate edges (in input order)
  const invalidEntries = [];    // invalid entries (original strings)
  const duplicateEdges = [];    // first-seen duplicates
  const seenEdges = new Set();  // for duplicate detection
  const duplicateSeen = new Set();

  for (const entry of data) {
    if (typeof entry !== 'string') {
      invalidEntries.push(String(entry));
      continue;
    }

    const trimmed = entry.trim();

    // Validate format
    if (!isValidEdge(trimmed)) {
      invalidEntries.push(entry);
      continue;
    }

    const [parent, child] = trimmed.split('->');

    // Self-loop check (caught by regex already since X->X would pass /^[A-Z]->[A-Z]$/ but we check)
    if (parent === child) {
      invalidEntries.push(entry);
      continue;
    }

    // Duplicate check
    if (seenEdges.has(trimmed)) {
      if (!duplicateSeen.has(trimmed)) {
        duplicateEdges.push(trimmed);
        duplicateSeen.add(trimmed);
      }
      continue;
    }

    seenEdges.add(trimmed);
    validEdges.push(trimmed);
  }

  // ── Step 2: Build directed graph (first-parent-wins) ───────────────────────
  // children[node] = ordered list of child nodes
  // parentOf[node] = parent node (first parent wins; later multi-parent edges discarded)
  const children = {};    // node -> [child, ...]
  const parentOf = {};    // child -> parent
  const allNodes = new Set();  // insertion-ordered set of all nodes encountered

  for (const edge of validEdges) {
    const [parent, child] = edge.split('->');

    allNodes.add(parent);
    allNodes.add(child);

    // First-parent-wins: discard if child already has a parent
    if (parentOf[child] !== undefined) {
      continue;
    }

    parentOf[child] = parent;
    if (!children[parent]) children[parent] = [];
    children[parent].push(child);
  }

  // ── Step 3: Find connected components (undirected BFS over effective edges) ─
  const componentId = {};      // node -> component index
  const componentNodes = [];   // component index -> [nodes]

  function getNeighbors(node) {
    const nbrs = [];
    if (parentOf[node] !== undefined) nbrs.push(parentOf[node]);
    if (children[node]) nbrs.push(...children[node]);
    return nbrs;
  }

  for (const startNode of allNodes) {
    if (componentId[startNode] !== undefined) continue;

    const compIdx = componentNodes.length;
    const component = [];
    const queue = [startNode];
    const inQueue = new Set([startNode]);

    while (queue.length > 0) {
      const curr = queue.shift();
      component.push(curr);
      componentId[curr] = compIdx;

      for (const nb of getNeighbors(curr)) {
        if (!inQueue.has(nb)) {
          inQueue.add(nb);
          queue.push(nb);
        }
      }
    }

    componentNodes.push(component);
  }

  // ── Step 4: Build hierarchy for each component ─────────────────────────────

  /** Recursively build nested tree object */
  function buildSubtree(node) {
    const subtree = {};
    const nodeChildren = children[node] || [];
    for (const child of nodeChildren) {
      subtree[child] = buildSubtree(child);
    }
    return subtree;
  }

  /** Calculate max depth (root-to-leaf node count) */
  function calculateDepth(node) {
    const nodeChildren = children[node] || [];
    if (nodeChildren.length === 0) return 1;
    return 1 + Math.max(...nodeChildren.map(calculateDepth));
  }

  const hierarchies = [];

  for (const component of componentNodes) {
    // Find nodes with no parent → root candidates
    const rootCandidates = component.filter(n => parentOf[n] === undefined);

    let root;
    let hasCycle = false;

    if (rootCandidates.length === 0) {
      // Pure cycle: all nodes have parents → use lex-smallest as root
      root = [...component].sort()[0];
      hasCycle = true;
    } else {
      // Sort lex in case of multiple roots (shouldn't happen with first-parent-wins, but safe)
      root = [...rootCandidates].sort()[0];
    }

    if (hasCycle) {
      hierarchies.push({
        root,
        tree: {},
        has_cycle: true,
      });
    } else {
      const tree = {};
      tree[root] = buildSubtree(root);
      const depth = calculateDepth(root);
      hierarchies.push({ root, tree, depth });
    }
  }

  // ── Step 5: Summary ────────────────────────────────────────────────────────
  const nonCyclicTrees = hierarchies.filter(h => !h.has_cycle);
  const cyclicTrees = hierarchies.filter(h => h.has_cycle);

  let largestTreeRoot = null;
  if (nonCyclicTrees.length > 0) {
    const sorted = [...nonCyclicTrees].sort((a, b) => {
      if (b.depth !== a.depth) return b.depth - a.depth;  // descending depth
      return a.root.localeCompare(b.root);               // ascending lex
    });
    largestTreeRoot = sorted[0].root;
  }

  return {
    user_id: USER_ID,
    email_id: EMAIL_ID,
    college_roll_number: COLLEGE_ROLL_NUMBER,
    hierarchies,
    invalid_entries: invalidEntries,
    duplicate_edges: duplicateEdges,
    summary: {
      total_trees: nonCyclicTrees.length,
      total_cycles: cyclicTrees.length,
      largest_tree_root: largestTreeRoot,
    },
  };
}

// ─── Routes ───────────────────────────────────────────────────────────────────

app.post('/bfhl', (req, res) => {
  try {
    const { data } = req.body;

    if (data === undefined || data === null) {
      return res.status(400).json({ error: 'Missing required field: data' });
    }

    const result = processData(data);
    return res.status(200).json(result);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }
});

// Fallback: serve index.html for any non-API GET request
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ─── Start Server ─────────────────────────────────────────────────────────────
// Run directly with `node server.js` locally; export for Vercel serverless
if (require.main === module) {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => {
    console.log(`✅  BFHL API running at http://localhost:${PORT}`);
    console.log(`    POST /bfhl  →  ready`);
  });
}

module.exports = app;
