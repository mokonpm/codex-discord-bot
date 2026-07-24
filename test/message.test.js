import assert from "node:assert/strict";
import test from "node:test";
import {
  discordMessageLimit,
  parsePositiveInteger,
  splitMessage,
} from "../src/message.js";

test("splitMessage supplies a fallback for empty output", () => {
  assert.deepEqual(splitMessage("  "), [
    "Codex finished without a final message.",
  ]);
});

test("splitMessage keeps every chunk below Discord's limit", () => {
  const input = `${"a".repeat(1_000)}\n${"b".repeat(1_000)}\n${"c".repeat(1_000)}`;
  const chunks = splitMessage(input);

  assert.ok(chunks.length > 1);
  assert.ok(chunks.every((chunk) => chunk.length < discordMessageLimit));
  assert.equal(chunks.join("\n"), input);
});

test("splitMessage hard-splits long lines without losing text", () => {
  const input = "x".repeat(5_000);
  const chunks = splitMessage(input);

  assert.ok(chunks.every((chunk) => chunk.length < discordMessageLimit));
  assert.equal(chunks.join(""), input);
});

test("parsePositiveInteger accepts positive integers", () => {
  assert.equal(parsePositiveInteger("12", "LIMIT"), 12);
});

test("parsePositiveInteger rejects invalid limits", () => {
  for (const value of ["", "0", "-1", "2.5", "10oops"]) {
    assert.throws(
      () => parsePositiveInteger(value, "LIMIT"),
      /LIMIT must be a positive integer/,
    );
  }
});
