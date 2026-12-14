import assert from "node:assert/strict";
import test from "node:test";
import {
  generateConversionSteps,
  validateExpression,
} from "./expressionConversions.ts";

test("Infix → Postfix handles right-associative ^ and flags exam trap", () => {
  const res = generateConversionSteps("A+B^C^D*E", "infix-to-postfix");
  assert.equal(res.valid, true);
  assert.equal(res.finalOutput, "ABCD^^E*+");
  assert.ok(
    res.steps.some((s) => s.examTrap?.includes("Right-associative")),
    "expected right-associative exam trap callout"
  );
});

test("Infix → Postfix handles nested parentheses", () => {
  const res = generateConversionSteps("((A+B)*C-(D-E))/F", "infix-to-postfix");
  assert.equal(res.valid, true);
  assert.equal(res.finalOutput, "AB+C*DE--F/");
});

test("Infix → Prefix uses 3-step reverse method accurately", () => {
  const res1 = generateConversionSteps("A+B^C^D*E", "infix-to-prefix");
  assert.equal(res1.valid, true);
  assert.equal(res1.finalOutput, "+A*^B^CDE");
  assert.ok(res1.prefixPipeline);

  const res2 = generateConversionSteps("A-B-C", "infix-to-prefix");
  assert.equal(res2.valid, true);
  assert.equal(res2.finalOutput, "--ABC");
});

test("Postfix → Infix preserves operand order on non-commutative operators", () => {
  const res = generateConversionSteps("AB+CD-*", "postfix-to-infix");
  assert.equal(res.valid, true);
  assert.equal(res.finalOutput, "((A+B)*(C-D))");
});

test("Prefix → Infix scans right-to-left accurately", () => {
  const res = generateConversionSteps("+A*^B^CDE", "prefix-to-infix");
  assert.equal(res.valid, true);
  assert.equal(res.finalOutput, "(A+((B^(C^D))*E))");
});

test("Postfix ↔ Prefix direct conversions are exact inverses", () => {
  const p2pre = generateConversionSteps("AB+CD-*", "postfix-to-prefix");
  assert.equal(p2pre.valid, true);
  assert.equal(p2pre.finalOutput, "*+AB-CD");

  const pre2p = generateConversionSteps("*+AB-CD", "prefix-to-postfix");
  assert.equal(pre2p.valid, true);
  assert.equal(pre2p.finalOutput, "AB+CD-*");
});

test("Validation catches unbalanced parens and bad operand/operator counts", () => {
  const badParen = validateExpression("(A+B", "infix-to-postfix");
  assert.equal(badParen.valid, false);
  assert.equal(badParen.balancedParens, false);

  const badCount = validateExpression("A+B+", "infix-to-postfix");
  assert.equal(badCount.valid, false);
  assert.equal(badCount.countFormulaOk, false);

  const underflow = generateConversionSteps("+AB", "postfix-to-infix");
  assert.equal(underflow.valid, false);
});
