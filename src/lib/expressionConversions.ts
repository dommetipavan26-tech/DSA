export type ConversionMode =
  | "infix-to-postfix"
  | "infix-to-prefix"
  | "postfix-to-infix"
  | "prefix-to-infix"
  | "postfix-to-prefix"
  | "prefix-to-postfix";

export interface ConversionModeMeta {
  id: ConversionMode;
  label: string;
  shortLabel: string;
  scanDirection: "Left → Right" | "Right → Left" | "3-Step Reverse";
  expectsParens: boolean;
  defaultExpr: string;
  presets: { label: string; expr: string; note?: string }[];
}

export interface ConversionValidation {
  valid: boolean;
  tokens: string[];
  operandCount: number;
  operatorCount: number;
  balancedParens: boolean;
  countFormulaOk: boolean;
  error?: string;
}

export interface ConversionStep {
  stepNum: number;
  symbol: string;
  tokenIdx: number;
  stack: string[];
  output: string;
  rule: string;
  examTrap?: string;
}

export interface ConversionResult {
  mode: ConversionMode;
  valid: boolean;
  validation: ConversionValidation;
  tokens: string[];
  /** For infix-to-prefix: step 1 reversed+swapped tokens, step 2 postfix string, step 3 final prefix */
  prefixPipeline?: {
    reversedInfix: string;
    intermediatePostfix: string;
    finalPrefix: string;
  };
  steps: ConversionStep[];
  finalOutput: string;
}

export const CONVERSION_MODES: ConversionModeMeta[] = [
  {
    id: "infix-to-postfix",
    label: "Infix → Postfix",
    shortLabel: "Infix → Postfix",
    scanDirection: "Left → Right",
    expectsParens: true,
    defaultExpr: "A+B^C^D*E",
    presets: [
      { label: "Right-Assoc ^ Trap", expr: "A+B^C^D*E", note: "Tests ^ right-associativity" },
      { label: "Nested Parens", expr: "((A+B)*C-(D-E))/F" },
      { label: "Classic Exam", expr: "A+B*C-(D/E^F)*G" },
    ],
  },
  {
    id: "infix-to-prefix",
    label: "Infix → Prefix",
    shortLabel: "Infix → Prefix",
    scanDirection: "3-Step Reverse",
    expectsParens: true,
    defaultExpr: "A+B^C^D*E",
    presets: [
      { label: "Right-Assoc ^ Trap", expr: "A+B^C^D*E", note: "Flipped tie-breaker rule" },
      { label: "Left-Assoc - Trap", expr: "A-B-C", note: "Strict > for left-assoc" },
      { label: "Nested Parens", expr: "(A+B)*(C-D)" },
    ],
  },
  {
    id: "postfix-to-infix",
    label: "Postfix → Infix",
    shortLabel: "Postfix → Infix",
    scanDirection: "Left → Right",
    expectsParens: false,
    defaultExpr: "AB+CD-*",
    presets: [
      { label: "Classic", expr: "AB+CD-*" },
      { label: "Power & Div", expr: "ABC^D/+E-" },
      { label: "Non-Commutative", expr: "AB-CD/-" },
    ],
  },
  {
    id: "prefix-to-infix",
    label: "Prefix → Infix",
    shortLabel: "Prefix → Infix",
    scanDirection: "Right → Left",
    expectsParens: false,
    defaultExpr: "*+AB-CD",
    presets: [
      { label: "Classic", expr: "*+AB-CD" },
      { label: "Right-Assoc ^", expr: "+A*^B^CDE" },
      { label: "Non-Commutative", expr: "--ABC" },
    ],
  },
  {
    id: "postfix-to-prefix",
    label: "Postfix → Prefix",
    shortLabel: "Postfix → Prefix",
    scanDirection: "Left → Right",
    expectsParens: false,
    defaultExpr: "AB+CD-*",
    presets: [
      { label: "Classic", expr: "AB+CD-*" },
      { label: "Complex", expr: "ABC*+DE/-" },
    ],
  },
  {
    id: "prefix-to-postfix",
    label: "Prefix → Postfix",
    shortLabel: "Prefix → Postfix",
    scanDirection: "Right → Left",
    expectsParens: false,
    defaultExpr: "*+AB-CD",
    presets: [
      { label: "Classic", expr: "*+AB-CD" },
      { label: "Right-Assoc ^", expr: "+A*^B^CDE" },
    ],
  },
];

export const PRECEDENCE_TABLE = [
  {
    op: "^",
    name: "Exponentiation",
    prec: 3,
    assoc: "Right → Left",
    trap: "B^C^D = B^(C^D). In Infix → Postfix, do NOT pop '^' for incoming '^'.",
  },
  {
    op: "* , /",
    name: "Multiply / Divide",
    prec: 2,
    assoc: "Left → Right",
    trap: "Equal precedence pops top first: A/B*C = (A/B)*C.",
  },
  {
    op: "+ , -",
    name: "Add / Subtract",
    prec: 1,
    assoc: "Left → Right",
    trap: "In Infix → Prefix (reversed scan), equal-precedence left-assoc ops do NOT pop.",
  },
  {
    op: "(  )",
    name: "Parentheses",
    prec: 0,
    assoc: "Grouping",
    trap: "'(' is pushed unconditionally and acts as a barrier until matching ')' arrives.",
  },
];

const OPERATORS = new Set(["+", "-", "*", "/", "^"]);

export function isOperator(tok: string): boolean {
  return OPERATORS.has(tok);
}

export function precedence(op: string): number {
  if (op === "^") return 3;
  if (op === "*" || op === "/") return 2;
  if (op === "+" || op === "-") return 1;
  return 0;
}

export function isRightAssociative(op: string): boolean {
  return op === "^";
}

export function tokenizeExpression(raw: string): { tokens: string[]; invalidChar?: string } {
  const tokens: string[] = [];
  let i = 0;
  while (i < raw.length) {
    const ch = raw[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (OPERATORS.has(ch) || ch === "(" || ch === ")") {
      tokens.push(ch);
      i++;
      continue;
    }
    if (/[A-Za-z]/.test(ch)) {
      tokens.push(ch.toUpperCase());
      i++;
      continue;
    }
    if (/[0-9]/.test(ch)) {
      let num = ch;
      while (i + 1 < raw.length && /[0-9]/.test(raw[i + 1])) {
        i++;
        num += raw[i];
      }
      tokens.push(num);
      i++;
      continue;
    }
    return { tokens, invalidChar: ch };
  }
  return { tokens };
}

export function validateExpression(raw: string, mode: ConversionMode): ConversionValidation {
  const meta = CONVERSION_MODES.find((m) => m.id === mode)!;
  const { tokens, invalidChar } = tokenizeExpression(raw);

  if (invalidChar) {
    return {
      valid: false,
      tokens,
      operandCount: 0,
      operatorCount: 0,
      balancedParens: true,
      countFormulaOk: false,
      error: `Unsupported character '${invalidChar}'. Use A-Z, numbers, + - * / ^${meta.expectsParens ? " and ( )" : ""}.`,
    };
  }

  if (tokens.length === 0) {
    return {
      valid: false,
      tokens,
      operandCount: 0,
      operatorCount: 0,
      balancedParens: true,
      countFormulaOk: false,
      error: "Enter an expression to trace.",
    };
  }

  let depth = 0;
  let balancedParens = true;
  let operandCount = 0;
  let operatorCount = 0;

  for (const t of tokens) {
    if (t === "(") {
      if (!meta.expectsParens) {
        return {
          valid: false,
          tokens,
          operandCount,
          operatorCount,
          balancedParens: false,
          countFormulaOk: false,
          error: `${meta.shortLabel} does not use parentheses.`,
        };
      }
      depth++;
    } else if (t === ")") {
      if (!meta.expectsParens) {
        return {
          valid: false,
          tokens,
          operandCount,
          operatorCount,
          balancedParens: false,
          countFormulaOk: false,
          error: `${meta.shortLabel} does not use parentheses.`,
        };
      }
      depth--;
      if (depth < 0) balancedParens = false;
    } else if (isOperator(t)) {
      operatorCount++;
    } else {
      operandCount++;
    }
  }
  if (depth !== 0) balancedParens = false;

  const countFormulaOk = operandCount > 0 && operandCount - operatorCount === 1;

  if (!balancedParens) {
    return {
      valid: false,
      tokens,
      operandCount,
      operatorCount,
      balancedParens,
      countFormulaOk,
      error: "Unbalanced parentheses: every '(' must have a matching ')'.",
    };
  }

  if (!countFormulaOk) {
    return {
      valid: false,
      tokens,
      operandCount,
      operatorCount,
      balancedParens,
      countFormulaOk,
      error: `Invalid operand/operator balance: found ${operandCount} operand(s) and ${operatorCount} operator(s) (need Operands − Operators = 1).`,
    };
  }

  // Basic infix syntax check: no two adjacent operands or two adjacent operators
  if (meta.expectsParens) {
    for (let i = 0; i < tokens.length; i++) {
      const cur = tokens[i];
      const prev = i > 0 ? tokens[i - 1] : null;
      const isOp = isOperator(cur);
      const isOperand = !isOp && cur !== "(" && cur !== ")";
      if (isOp && (prev === null || isOperator(prev) || prev === "(")) {
        return {
          valid: false,
          tokens,
          operandCount,
          operatorCount,
          balancedParens,
          countFormulaOk,
          error: `Operator '${cur}' is missing a left operand.`,
        };
      }
      if (isOperand && prev !== null && !isOperator(prev) && prev !== "(") {
        return {
          valid: false,
          tokens,
          operandCount,
          operatorCount,
          balancedParens,
          countFormulaOk,
          error: `Missing operator between '${prev}' and '${cur}'.`,
        };
      }
      if (cur === ")" && prev === "(") {
        return {
          valid: false,
          tokens,
          operandCount,
          operatorCount,
          balancedParens,
          countFormulaOk,
          error: "Empty parentheses '()' are not allowed.",
        };
      }
    }
    if (isOperator(tokens[tokens.length - 1])) {
      return {
        valid: false,
        tokens,
        operandCount,
        operatorCount,
        balancedParens,
        countFormulaOk,
        error: `Expression cannot end with operator '${tokens[tokens.length - 1]}'.`,
      };
    }
  }

  return {
    valid: true,
    tokens,
    operandCount,
    operatorCount,
    balancedParens,
    countFormulaOk,
  };
}

function joinOutput(parts: string[]): string {
  const needsSpaces = parts.some((p) => p.length > 1);
  return parts.join(needsSpaces ? " " : "");
}

export function generateConversionSteps(raw: string, mode: ConversionMode): ConversionResult {
  const validation = validateExpression(raw, mode);
  if (!validation.valid) {
    return {
      mode,
      valid: false,
      validation,
      tokens: validation.tokens,
      steps: [
        {
          stepNum: 0,
          symbol: "—",
          tokenIdx: -1,
          stack: [],
          output: "",
          rule: validation.error ?? "Invalid expression.",
        },
      ],
      finalOutput: "",
    };
  }

  const tokens = validation.tokens;

  if (mode === "infix-to-postfix" || mode === "infix-to-prefix") {
    const isPrefix = mode === "infix-to-prefix";
    const workTokens = isPrefix
      ? [...tokens].reverse().map((t) => (t === "(" ? ")" : t === ")" ? "(" : t))
      : tokens;

    const stack: string[] = [];
    const out: string[] = [];
    const steps: ConversionStep[] = [
      {
        stepNum: 0,
        symbol: "START",
        tokenIdx: -1,
        stack: [],
        output: "",
        rule: isPrefix
          ? `Step 1: Reversed infix & swapped ( ↔ ) → "${joinOutput(workTokens)}". Now scan Left → Right.`
          : `Ready to scan ${workTokens.length} token(s) Left → Right using the operator stack.`,
      },
    ];

    for (let i = 0; i < workTokens.length; i++) {
      const tok = workTokens[i];
      if (!isOperator(tok) && tok !== "(" && tok !== ")") {
        out.push(tok);
        steps.push({
          stepNum: steps.length,
          symbol: tok,
          tokenIdx: i,
          stack: [...stack],
          output: joinOutput(out),
          rule: `Operand '${tok}' → append directly to output.`,
        });
      } else if (tok === "(") {
        stack.push(tok);
        steps.push({
          stepNum: steps.length,
          symbol: tok,
          tokenIdx: i,
          stack: [...stack],
          output: joinOutput(out),
          rule: `Push '(' onto operator stack as a grouping barrier.`,
        });
      } else if (tok === ")") {
        const popped: string[] = [];
        while (stack.length && stack[stack.length - 1] !== "(") {
          const top = stack.pop()!;
          popped.push(top);
          out.push(top);
        }
        if (stack.length && stack[stack.length - 1] === "(") {
          stack.pop();
        }
        steps.push({
          stepNum: steps.length,
          symbol: tok,
          tokenIdx: i,
          stack: [...stack],
          output: joinOutput(out),
          rule: popped.length
            ? `Pop [${popped.join(", ")}] to output until '(', then discard '(' & ')'.`
            : `Discard matching '(' & ')'.`,
        });
      } else {
        // Operator
        const popped: string[] = [];
        let examTrap: string | undefined;

        while (stack.length && stack[stack.length - 1] !== "(") {
          const top = stack[stack.length - 1];
          const pTop = precedence(top);
          const pCur = precedence(tok);

          // Standard Infix -> Postfix:
          //   Left-assoc: pop while prec(top) >= prec(cur)
          //   Right-assoc (^): pop while prec(top) > prec(cur)
          // Reversed Infix -> Prefix (flipped tie-breaker!):
          //   Left-assoc: pop while prec(top) > prec(cur)
          //   Right-assoc (^): pop while prec(top) >= prec(cur)
          const shouldPop = isPrefix
            ? isRightAssociative(tok)
              ? pTop >= pCur
              : pTop > pCur
            : isRightAssociative(tok)
            ? pTop > pCur
            : pTop >= pCur;

          if (pTop === pCur) {
            if (!isPrefix && isRightAssociative(tok)) {
              examTrap = `Right-associative '^': do NOT pop '^' from the stack — push incoming '^' on top so B^C^D groups as B^(C^D).`;
            } else if (!isPrefix && !isRightAssociative(tok)) {
              examTrap = `Equal precedence & Left-associative: pop '${top}' BEFORE pushing '${tok}'.`;
            } else if (isPrefix && !isRightAssociative(tok)) {
              examTrap = `Infix → Prefix tie-breaker flip: for left-associative '${tok}' during reversed scan, do NOT pop equal-precedence '${top}' (use strict >).`;
            } else if (isPrefix && isRightAssociative(tok)) {
              examTrap = `Infix → Prefix tie-breaker flip: for right-associative '^' during reversed scan, POP equal-precedence '^' (use >=) so final reversal preserves B^(C^D).`;
            }
          }

          if (!shouldPop) break;
          popped.push(stack.pop()!);
          out.push(popped[popped.length - 1]);
        }

        stack.push(tok);
        steps.push({
          stepNum: steps.length,
          symbol: tok,
          tokenIdx: i,
          stack: [...stack],
          output: joinOutput(out),
          rule: popped.length
            ? `Pop [${popped.join(", ")}] (higher/equal prec) to output, then push '${tok}'.`
            : `Push operator '${tok}' (prec ${precedence(tok)}) onto stack.`,
          examTrap,
        });
      }
    }

    if (stack.length) {
      const drained: string[] = [];
      while (stack.length) {
        const top = stack.pop()!;
        drained.push(top);
        out.push(top);
      }
      steps.push({
        stepNum: steps.length,
        symbol: "END",
        tokenIdx: workTokens.length,
        stack: [],
        output: joinOutput(out),
        rule: `End of input → drain remaining stack [${drained.join(", ")}] to output.`,
      });
    }

    const intermediatePostfix = joinOutput(out);
    if (isPrefix) {
      const reversedFinal = joinOutput([...out].reverse());
      steps.push({
        stepNum: steps.length,
        symbol: "REV",
        tokenIdx: workTokens.length,
        stack: [],
        output: reversedFinal,
        rule: `Step 3: Reverse intermediate postfix "${intermediatePostfix}" → Prefix "${reversedFinal}".`,
      });
      return {
        mode,
        valid: true,
        validation,
        tokens: workTokens,
        prefixPipeline: {
          reversedInfix: joinOutput(workTokens),
          intermediatePostfix,
          finalPrefix: reversedFinal,
        },
        steps,
        finalOutput: reversedFinal,
      };
    }

    return {
      mode,
      valid: true,
      validation,
      tokens: workTokens,
      steps,
      finalOutput: intermediatePostfix,
    };
  }

  // Stack-of-expressions modes: postfix-to-infix, prefix-to-infix, postfix-to-prefix, prefix-to-postfix
  const scanRightToLeft = mode === "prefix-to-infix" || mode === "prefix-to-postfix";
  const indices = scanRightToLeft
    ? Array.from({ length: tokens.length }, (_, k) => tokens.length - 1 - k)
    : Array.from({ length: tokens.length }, (_, k) => k);

  const stack: string[] = [];
  const steps: ConversionStep[] = [
    {
      stepNum: 0,
      symbol: "START",
      tokenIdx: -1,
      stack: [],
      output: "",
      rule: scanRightToLeft
        ? `Scan ${tokens.length} token(s) Right → Left. Operands push; operators combine top 2.`
        : `Scan ${tokens.length} token(s) Left → Right. Operands push; operators combine top 2.`,
    },
  ];

  const compactJoin = tokens.every((t) => t.length === 1);
  const sep = compactJoin ? "" : " ";

  for (const idx of indices) {
    const tok = tokens[idx];
    if (!isOperator(tok)) {
      stack.push(tok);
      steps.push({
        stepNum: steps.length,
        symbol: tok,
        tokenIdx: idx,
        stack: [...stack],
        output: stack[stack.length - 1] ?? "",
        rule: `Operand '${tok}' → push onto expression stack.`,
      });
    } else {
      if (stack.length < 2) {
        return {
          mode,
          valid: false,
          validation: {
            ...validation,
            valid: false,
            error: `Stack underflow at operator '${tok}' (position ${idx + 1}): check ${scanRightToLeft ? "prefix" : "postfix"} token order.`,
          },
          tokens,
          steps: [
            {
              stepNum: 0,
              symbol: tok,
              tokenIdx: idx,
              stack: [...stack],
              output: "",
              rule: `Stack underflow at '${tok}': fewer than 2 operands available.`,
            },
          ],
          finalOutput: "",
        };
      }

      const firstPop = stack.pop()!;
      const secondPop = stack.pop()!;
      const left = scanRightToLeft ? firstPop : secondPop;
      const right = scanRightToLeft ? secondPop : firstPop;

      let combined: string;
      if (mode === "postfix-to-infix" || mode === "prefix-to-infix") {
        combined = `(${left}${tok}${right})`;
      } else if (mode === "postfix-to-prefix") {
        combined = `${tok}${sep}${left}${sep}${right}`;
      } else {
        // prefix-to-postfix
        combined = `${left}${sep}${right}${sep}${tok}`;
      }

      stack.push(combined);

      let examTrap: string | undefined;
      if (tok === "-" || tok === "/" || tok === "^") {
        examTrap = scanRightToLeft
          ? `Right → Left scan: first pop '${firstPop}' is LEFT operand, second pop '${secondPop}' is RIGHT operand.`
          : `Non-commutative '${tok}': first pop '${firstPop}' is RIGHT operand, second pop '${secondPop}' is LEFT operand!`;
      }

      steps.push({
        stepNum: steps.length,
        symbol: tok,
        tokenIdx: idx,
        stack: [...stack],
        output: combined,
        rule: `Operator '${tok}' → pop '${firstPop}' & '${secondPop}', push "${combined}".`,
        examTrap,
      });
    }
  }

  if (stack.length !== 1) {
    return {
      mode,
      valid: false,
      validation: {
        ...validation,
        valid: false,
        error: `Expression ended with ${stack.length} items on stack instead of 1 — verify token order.`,
      },
      tokens,
      steps: [
        {
          stepNum: 0,
          symbol: "ERR",
          tokenIdx: -1,
          stack: [...stack],
          output: "",
          rule: `Malformed expression: ${stack.length} items left on stack.`,
        },
      ],
      finalOutput: "",
    };
  }

  return {
    mode,
    valid: true,
    validation,
    tokens,
    steps,
    finalOutput: stack[0],
  };
}
