const express = require('express');
const cors = require('cors');
const app = express();

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// ── YOUR PERSONAL DETAILS ──────────────────────────────────────
const USER_ID = "shanmukhi_30072005";
const EMAIL_ID = "sy8754@srmist.edu.in";
const COLLEGE_ROLL = "RA2311056010186";    // your roll number
// ───────────────────────────────────────────────────────────────

function processData(data) {
  const invalid_entries = [];
  const duplicate_edges = [];
  const seenEdges = new Set();
  const validEdges = [];

  const validPattern = /^[A-Z]->[A-Z]$/;

  for (let raw of data) {
    const entry = (typeof raw === 'string') ? raw.trim() : String(raw).trim();

    // Check valid format: single uppercase letter -> single uppercase letter, no self-loop
    if (!validPattern.test(entry) || entry[0] === entry[3]) {
      invalid_entries.push(raw);
      continue;
    }

    if (seenEdges.has(entry)) {
      if (!duplicate_edges.includes(entry)) {
        duplicate_edges.push(entry);
      }
      continue;
    }

    seenEdges.add(entry);
    validEdges.push(entry);
  }

  // Build adjacency: parent -> [children], child -> [parents]
  const children = {};   // parent -> [child, ...]
  const parentCount = {}; // child -> first parent assigned
  const allNodes = new Set();

  for (const edge of validEdges) {
    const [parent, child] = edge.split('->');
    allNodes.add(parent);
    allNodes.add(child);

    if (!children[parent]) children[parent] = [];

    // Diamond rule: first-encountered parent wins
    if (parentCount[child] === undefined) {
      parentCount[child] = parent;
      children[parent].push(child);
    }
    // else: silently discard
  }

  // Find roots: nodes that never appear as a child
  const childNodes = new Set(Object.keys(parentCount));
  const roots = [...allNodes].filter(n => !childNodes.has(n)).sort();

  // Group nodes into connected components
  function getGroup(startNode) {
    const visited = new Set();
    const queue = [startNode];
    while (queue.length) {
      const node = queue.shift();
      if (visited.has(node)) continue;
      visited.add(node);
      (children[node] || []).forEach(c => queue.push(c));
    }
    return visited;
  }

  // Detect cycle using DFS
  function hasCycle(root) {
    const visited = new Set();
    const stack = new Set();
    function dfs(node) {
      visited.add(node);
      stack.add(node);
      for (const child of (children[node] || [])) {
        if (!visited.has(child)) {
          if (dfs(child)) return true;
        } else if (stack.has(child)) {
          return true;
        }
      }
      stack.delete(node);
      return false;
    }
    return dfs(root);
  }

  // Build nested tree object
  function buildTree(node, visited = new Set()) {
    if (visited.has(node)) return {};
    visited.add(node);
    const obj = {};
    for (const child of (children[node] || [])) {
      obj[child] = buildTree(child, visited);
    }
    return obj;
  }

  // Depth = number of nodes on longest root-to-leaf path
  function getDepth(node, visited = new Set()) {
    if (visited.has(node)) return 0;
    visited.add(node);
    const kids = children[node] || [];
    if (kids.length === 0) return 1;
    return 1 + Math.max(...kids.map(c => getDepth(c, new Set([...visited]))));
  }

  const assignedNodes = new Set();
  const hierarchies = [];

  // Process trees from proper roots first
  for (const root of roots) {
    const group = getGroup(root);
    group.forEach(n => assignedNodes.add(n));

    const cyclic = hasCycle(root);
    if (cyclic) {
      hierarchies.push({ root, tree: {}, has_cycle: true });
    } else {
      const tree = { [root]: buildTree(root) };
      const depth = getDepth(root);
      hierarchies.push({ root, tree, depth });
    }
  }

  // Handle remaining nodes (pure cycles — no root found)
  const remaining = [...allNodes].filter(n => !assignedNodes.has(n));
  if (remaining.length) {
    // Group them by connectivity
    const processed = new Set();
    for (const node of remaining.sort()) {
      if (processed.has(node)) continue;
      const group = getGroup(node);
      group.forEach(n => processed.add(n));
      const groupRoot = [...group].sort()[0]; // lexicographically smallest
      hierarchies.push({ root: groupRoot, tree: {}, has_cycle: true });
    }
  }

  // Summary
  const nonCyclic = hierarchies.filter(h => !h.has_cycle);
  const total_trees = nonCyclic.length;
  const total_cycles = hierarchies.filter(h => h.has_cycle).length;

  let largest_tree_root = '';
  let maxDepth = -1;
  for (const h of nonCyclic) {
    if (h.depth > maxDepth || (h.depth === maxDepth && h.root < largest_tree_root)) {
      maxDepth = h.depth;
      largest_tree_root = h.root;
    }
  }

  return {
    user_id: USER_ID,
    email_id: EMAIL_ID,
    college_roll_number: COLLEGE_ROLL,
    hierarchies,
    invalid_entries,
    duplicate_edges,
    summary: { total_trees, total_cycles, largest_tree_root }
  };
}

app.post('/bfhl', (req, res) => {
  try {
    const { data } = req.body;
    if (!Array.isArray(data)) {
      return res.status(400).json({ error: '"data" must be an array' });
    }
    const result = processData(data);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: 'Internal server error', details: err.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));