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

export type AVLOpKind = "init" | "ins" | "del" | "imb" | "ll" | "rr" | "lr" | "rl";

export interface AVLStep {
  root: AVLNode | null;
  active: string[];
  visited: string[];
  warn: string[];
  msg: string;
  opKind?: AVLOpKind;
  codeMode?: "insert" | "delete";
  codeLine?: number;
  vars?: Record<string, string | number>;
}

export const AVL_INSERT_JAVA = `AVLNode insert(AVLNode n, int key) {
  if (n == null) return new AVLNode(key);
  if (key < n.val) n.left = insert(n.left, key);
  else if (key > n.val) n.right = insert(n.right, key);
  updateHeight(n);
  int bf = height(n.left) - height(n.right);
  if (bf > 1 && bf(n.left) >= 0) return rotRight(n);   // LL
  if (bf < -1 && bf(n.right) <= 0) return rotLeft(n);  // RR
  if (bf > 1) { n.left = rotLeft(n.left); return rotRight(n); }  // LR
  if (bf < -1) { n.right = rotRight(n.right); return rotLeft(n); } // RL
  return n;
}`;

export const AVL_DELETE_JAVA = `AVLNode delete(AVLNode n, int key) {
  if (n == null) return null;
  if (key < n.val) n.left = delete(n.left, key);
  else if (key > n.val) n.right = delete(n.right, key);
  else n = removeNodeOrSuccessor(n); // 0, 1, or 2 children
  if (n == null) return null;
  updateHeight(n);
  int bf = height(n.left) - height(n.right);
  if (bf > 1 && bf(n.left) >= 0) return rotRight(n);   // LL
  if (bf < -1 && bf(n.right) <= 0) return rotLeft(n);  // RR
  if (bf > 1) { n.left = rotLeft(n.left); return rotRight(n); }  // LR
  if (bf < -1) { n.right = rotRight(n.right); return rotLeft(n); } // RL
  return n;
}`;

export const AVL_INSERT_C = `struct Node* insert(struct Node* n, int key) {
  if (n == NULL) return createNode(key);
  if (key < n->val) n->left = insert(n->left, key);
  else if (key > n->val) n->right = insert(n->right, key);
  updateHeight(n);
  int bf = height(n->left) - height(n->right);
  if (bf > 1 && bfVal(n->left) >= 0) return rotRight(n);   // LL
  if (bf < -1 && bfVal(n->right) <= 0) return rotLeft(n);  // RR
  if (bf > 1) { n->left = rotLeft(n->left); return rotRight(n); }  // LR
  if (bf < -1) { n->right = rotRight(n->right); return rotLeft(n); } // RL
  return n;
}`;

export const AVL_DELETE_C = `struct Node* deleteNode(struct Node* n, int key) {
  if (n == NULL) return NULL;
  if (key < n->val) n->left = deleteNode(n->left, key);
  else if (key > n->val) n->right = deleteNode(n->right, key);
  else n = removeNodeOrSuccessor(n); // 0, 1, or 2 children
  if (n == NULL) return NULL;
  updateHeight(n);
  int bf = height(n->left) - height(n->right);
  if (bf > 1 && bfVal(n->left) >= 0) return rotRight(n);   // LL
  if (bf < -1 && bfVal(n->right) <= 0) return rotLeft(n);  // RR
  if (bf > 1) { n->left = rotLeft(n->left); return rotRight(n); }  // LR
  if (bf < -1) { n->right = rotRight(n->right); return rotLeft(n); } // RL
  return n;
}`;

export function rebalanceWithSteps(
  rawRoot: AVLNode | null,
  actionLabel: string,
  codeMode: "insert" | "delete" = "insert"
): {
  finalRoot: AVLNode | null;
  steps: AVLStep[];
} {
  let cur = cloneAVL(rawRoot);
  const steps: AVLStep[] = [];
  let guard = 0;
  const lineOffset = codeMode === "delete" ? 2 : 0;

  while (guard++ < 10) {
    const unbalanced = findDeepestUnbalanced(cur);
    if (!unbalanced) break;

    const uVal = unbalanced.val;
    const bf = avlBF(unbalanced);
    const bfStr = bf > 0 ? `+${bf}` : `${bf}`;

    steps.push({
      root: cloneAVL(cur),
      active: [],
      visited: [],
      warn: [`avl-${uVal}`],
      msg: `${actionLabel} caused imbalance at node ${uVal} (BF = ${bfStr}).`,
      opKind: "imb",
      codeMode,
      codeLine: 6 + lineOffset,
      vars: { action: actionLabel, node: uVal, bf: bfStr },
    });

    if (bf > 1 && avlBF(unbalanced.left) >= 0) {
      cur = transformNode(cur, uVal, (t) => rotRight(t));
      steps.push({
        root: cloneAVL(cur),
        active: [],
        visited: [`avl-${uVal}`],
        warn: [],
        msg: `LL case at ${uVal} -> Right Rotate to restore balance.`,
        opKind: "ll",
        codeMode,
        codeLine: 7 + lineOffset,
        vars: { pivot: uVal, rotation: "LL → RightRotate", bf: bfStr },
      });
    } else if (bf < -1 && avlBF(unbalanced.right) <= 0) {
      cur = transformNode(cur, uVal, (t) => rotLeft(t));
      steps.push({
        root: cloneAVL(cur),
        active: [],
        visited: [`avl-${uVal}`],
        warn: [],
        msg: `RR case at ${uVal} -> Left Rotate to restore balance.`,
        opKind: "rr",
        codeMode,
        codeLine: 8 + lineOffset,
        vars: { pivot: uVal, rotation: "RR → LeftRotate", bf: bfStr },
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
        opKind: "lr",
        codeMode,
        codeLine: 9 + lineOffset,
        vars: { pivot: uVal, child: childVal, rotation: "LR (1/2 LeftRotate)" },
      });
      cur = transformNode(cur, uVal, (t) => rotRight(t));
      steps.push({
        root: cloneAVL(cur),
        active: [],
        visited: [`avl-${uVal}`],
        warn: [],
        msg: `LR step 2/2: Right Rotate ${uVal} to restore balance.`,
        opKind: "lr",
        codeMode,
        codeLine: 9 + lineOffset,
        vars: { pivot: uVal, rotation: "LR (2/2 RightRotate)" },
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
        opKind: "rl",
        codeMode,
        codeLine: 10 + lineOffset,
        vars: { pivot: uVal, child: childVal, rotation: "RL (1/2 RightRotate)" },
      });
      cur = transformNode(cur, uVal, (t) => rotLeft(t));
      steps.push({
        root: cloneAVL(cur),
        active: [],
        visited: [`avl-${uVal}`],
        warn: [],
        msg: `RL step 2/2: Left Rotate ${uVal} to restore balance.`,
        opKind: "rl",
        codeMode,
        codeLine: 10 + lineOffset,
        vars: { pivot: uVal, rotation: "RL (2/2 LeftRotate)" },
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
      opKind: "init",
      codeMode: "insert",
      vars: { queue: vals.length, height: 0 },
    },
  ];
  for (const v of vals) {
    if (containsAVL(root, v)) continue;
    const raw = insertRawNoBalance(cloneAVL(root), v);
    const { finalRoot, steps: rotSteps } = rebalanceWithSteps(raw, `Inserting ${v}`, "insert");
    if (rotSteps.length === 0) {
      out.push({
        root: cloneAVL(raw),
        active: [`avl-${v}`],
        visited: [],
        warn: [],
        msg: `Inserted ${v} — all balance factors remain within [-1, +1].`,
        opKind: "ins",
        codeMode: "insert",
        codeLine: 11,
        vars: { key: v, status: "balanced", height: avlH(raw) },
      });
    } else {
      out.push(...rotSteps);
    }
    root = finalRoot;
  }
  return out;
}
