export interface TreeNodeData {
  id: string;
  label: string;
  bf?: number;
  height?: number;
  left?: TreeNodeData | null;
  right?: TreeNodeData | null;
}

export function buildLevelOrderTree(tokens: (string | null)[]): TreeNodeData | null {
  if (!tokens.length || tokens[0] === null) return null;
  const root: TreeNodeData = { id: "idx-0", label: tokens[0], left: null, right: null };
  const queue: TreeNodeData[] = [root];
  let i = 1;

  while (queue.length > 0 && i < tokens.length) {
    const parent = queue.shift()!;
    if (i < tokens.length) {
      const leftTok = tokens[i];
      if (leftTok !== null) {
        const leftNode: TreeNodeData = { id: `idx-${i}`, label: leftTok, left: null, right: null };
        parent.left = leftNode;
        queue.push(leftNode);
      }
      i++;
    }
    if (i < tokens.length) {
      const rightTok = tokens[i];
      if (rightTok !== null) {
        const rightNode: TreeNodeData = { id: `idx-${i}`, label: rightTok, left: null, right: null };
        parent.right = rightNode;
        queue.push(rightNode);
      }
      i++;
    }
  }
  return root;
}

export interface AVLNode {
  val: number;
  height: number;
  left: AVLNode | null;
  right: AVLNode | null;
}

export function avlH(n: AVLNode | null): number {
  return n ? n.height : 0;
}
export function avlBF(n: AVLNode | null): number {
  return n ? avlH(n.left) - avlH(n.right) : 0;
}
function avlUpd(n: AVLNode) {
  n.height = 1 + Math.max(avlH(n.left), avlH(n.right));
}
export function cloneAVL(n: AVLNode | null): AVLNode | null {
  return n
    ? { val: n.val, height: n.height, left: cloneAVL(n.left), right: cloneAVL(n.right) }
    : null;
}
function rotRight(y: AVLNode): AVLNode {
  const x = y.left!;
  const t2 = x.right;
  x.right = y;
  y.left = t2;
  avlUpd(y);
  avlUpd(x);
  return x;
}
function rotLeft(x: AVLNode): AVLNode {
  const y = x.right!;
  const t2 = y.left;
  y.left = x;
  x.right = t2;
  avlUpd(x);
  avlUpd(y);
  return y;
}

export function containsAVL(n: AVLNode | null, val: number): boolean {
  if (!n) return false;
  if (n.val === val) return true;
  return val < n.val ? containsAVL(n.left, val) : containsAVL(n.right, val);
}

export function insertRawNoBalance(n: AVLNode | null, val: number): AVLNode {
  if (!n) return { val, height: 1, left: null, right: null };
  if (val < n.val) n.left = insertRawNoBalance(n.left, val);
  else if (val > n.val) n.right = insertRawNoBalance(n.right, val);
  avlUpd(n);
  return n;
}

export function deleteRawNoBalance(n: AVLNode | null, val: number): AVLNode | null {
  if (!n) return null;
  if (val < n.val) n.left = deleteRawNoBalance(n.left, val);
  else if (val > n.val) n.right = deleteRawNoBalance(n.right, val);
  else {
    if (!n.left || !n.right) return n.left || n.right;
    let min = n.right;
    while (min.left) min = min.left;
    n.val = min.val;
    n.right = deleteRawNoBalance(n.right, min.val);
  }
  avlUpd(n);
  return n;
}

function findDeepestUnbalanced(n: AVLNode | null): AVLNode | null {
  if (!n) return null;
  const leftU = findDeepestUnbalanced(n.left);
  if (leftU) return leftU;
  const rightU = findDeepestUnbalanced(n.right);
  if (rightU) return rightU;
  return Math.abs(avlBF(n)) > 1 ? n : null;
}

function transformNode(
  n: AVLNode | null,
  targetVal: number,
  fn: (target: AVLNode) => AVLNode
): AVLNode | null {
  if (!n) return null;
  if (n.val === targetVal) return fn(n);
  if (targetVal < n.val) n.left = transformNode(n.left, targetVal, fn);
  else n.right = transformNode(n.right, targetVal, fn);
  avlUpd(n);
  return n;
}

export interface AVLStep {
  root: AVLNode | null;
  active: string[];
  visited: string[];
  warn: string[];
  msg: string;
}

export function rebalanceWithSteps(
  rawRoot: AVLNode | null,
  actionLabel: string
): {
  finalRoot: AVLNode | null;
  steps: AVLStep[];
} {
  let cur = cloneAVL(rawRoot);
  const steps: AVLStep[] = [];
  let guard = 0;

  while (guard++ < 10) {
    const unbalanced = findDeepestUnbalanced(cur);
    if (!unbalanced) break;

    const uVal = unbalanced.val;
    const bf = avlBF(unbalanced);

    steps.push({
      root: cloneAVL(cur),
      active: [],
      visited: [],
      warn: [`avl-${uVal}`],
      msg: `${actionLabel} caused imbalance at node ${uVal} (BF = ${bf > 0 ? `+${bf}` : bf}).`,
    });

    if (bf > 1 && avlBF(unbalanced.left) >= 0) {
      cur = transformNode(cur, uVal, (t) => rotRight(t));
      steps.push({
        root: cloneAVL(cur),
        active: [],
        visited: [`avl-${uVal}`],
        warn: [],
        msg: `LL case at ${uVal} -> Right Rotate to restore balance.`,
      });
    } else if (bf < -1 && avlBF(unbalanced.right) <= 0) {
      cur = transformNode(cur, uVal, (t) => rotLeft(t));
      steps.push({
        root: cloneAVL(cur),
        active: [],
        visited: [`avl-${uVal}`],
        warn: [],
        msg: `RR case at ${uVal} -> Left Rotate to restore balance.`,
      });
    } else if (bf > 1 && avlBF(unbalanced.left) < 0) {
      const childVal = unbalanced.left!.val;
      cur = transformNode(cur, uVal, (t) => {
        t.left = rotLeft(t.left!);
        avlUpd(t);
        return t;
      });
      steps.push({
        root: cloneAVL(cur),
        active: [`avl-${childVal}`],
        visited: [],
        warn: [`avl-${uVal}`],
        msg: `LR step 1/2: Left Rotate child ${childVal} (converting LR -> LL).`,
      });
      cur = transformNode(cur, uVal, (t) => rotRight(t));
      steps.push({
        root: cloneAVL(cur),
        active: [],
        visited: [`avl-${uVal}`],
        warn: [],
        msg: `LR step 2/2: Right Rotate ${uVal} to restore balance.`,
      });
    } else if (bf < -1 && avlBF(unbalanced.right) > 0) {
      const childVal = unbalanced.right!.val;
      cur = transformNode(cur, uVal, (t) => {
        t.right = rotRight(t.right!);
        avlUpd(t);
        return t;
      });
      steps.push({
        root: cloneAVL(cur),
        active: [`avl-${childVal}`],
        visited: [],
        warn: [`avl-${uVal}`],
        msg: `RL step 1/2: Right Rotate child ${childVal} (converting RL -> RR).`,
      });
      cur = transformNode(cur, uVal, (t) => rotLeft(t));
      steps.push({
        root: cloneAVL(cur),
        active: [],
        visited: [`avl-${uVal}`],
        warn: [],
        msg: `RL step 2/2: Left Rotate ${uVal} to restore balance.`,
      });
    }
  }

  return { finalRoot: cur, steps };
}

export function buildAVLSequence(vals: number[]): AVLStep[] {
  let root: AVLNode | null = null;
  const out: AVLStep[] = [
    {
      root: null,
      active: [],
      visited: [],
      warn: [],
      msg: `Ready to build AVL tree for [${vals.join(", ")}].`,
    },
  ];
  for (const v of vals) {
    if (containsAVL(root, v)) continue;
    const raw = insertRawNoBalance(cloneAVL(root), v);
    const { finalRoot, steps: rotSteps } = rebalanceWithSteps(raw, `Inserting ${v}`);
    if (rotSteps.length === 0) {
      out.push({
        root: cloneAVL(raw),
        active: [`avl-${v}`],
        visited: [],
        warn: [],
        msg: `Inserted ${v} — all balance factors remain within [-1, +1].`,
      });
    } else {
      out.push(...rotSteps);
    }
    root = finalRoot;
  }
  return out;
}
