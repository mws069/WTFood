import assert from "node:assert/strict";
import { test } from "node:test";
import { sha256Hex, splitFor, violatesFor } from "./lab.ts";

test("violatesFor: pork belly violates pork rules and diets, not allergies", () => {
  const v = violatesFor(["pork"]);
  for (const key of ["no_pork", "halal", "vegetarian", "vegan"]) assert.ok(v.includes(key), key);
  for (const key of ["peanut", "lactose", "gluten", "no_beef"]) assert.ok(!v.includes(key), key);
});

test("violatesFor: soy sauce contains wheat and soy", () => {
  const v = violatesFor(["soy_sauce"]);
  assert.ok(v.includes("gluten"));
  assert.ok(v.includes("soy"));
  assert.ok(!v.includes("vegan"));
});

test("violatesFor: plain rice violates nothing", () => {
  assert.deepEqual(violatesFor(["rice"]), []);
});

test("violatesFor: chicken is only a caution for halal, not a violation", () => {
  const v = violatesFor(["chicken"]);
  assert.ok(!v.includes("halal"));
  assert.ok(v.includes("vegetarian"));
});

test("sha256Hex and splitFor are stable", async () => {
  const hash = await sha256Hex(new TextEncoder().encode("abc").buffer as ArrayBuffer);
  assert.equal(hash, "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  assert.equal(splitFor(hash), splitFor(hash));
  assert.equal(splitFor("0".repeat(64)), "test");
  assert.equal(splitFor("f".repeat(64)), "kb");
});
