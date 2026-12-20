const { test } = require("node:test");
const assert = require("node:assert/strict");
const { normalizePreset, resolveHarnessPreset } = require("../src/sample/harness-preset.cjs");

test("normalizePreset accepts shared harness spellings", () => {
  assert.equal(normalizePreset("matching"), "matching");
  assert.equal(normalizePreset("non-matching"), "nonmatching");
  assert.equal(normalizePreset("nonmatching"), "nonmatching");
  assert.equal(normalizePreset("none"), null);
});

test("resolveHarnessPreset reads identity query override", () => {
  const originalWindow = global.window;
  global.window = { location: { search: "?identity=carol" } };
  global.document = { cookie: "" };
  try {
    assert.equal(resolveHarnessPreset().identity, "carol");
  } finally {
    global.window = originalWindow;
  }
});

test("resolveHarnessPreset reads sample-preset cookie when query is absent", () => {
  const originalDocument = global.document;
  const originalWindow = global.window;
  global.document = { cookie: "sample-preset=non-matching" };
  global.window = { location: { search: "" } };
  try {
    const resolved = resolveHarnessPreset();
    assert.equal(resolved.preset, "nonmatching");
  } finally {
    global.document = originalDocument;
    global.window = originalWindow;
  }
});

test("only paired Live E2E identities and demo roles supply a claim", (t) => {
  const originalDocument = global.document;
  const originalWindow = global.window;
  t.after(() => {
    global.document = originalDocument;
    global.window = originalWindow;
  });
  global.window = { location: { search: "" } };
  global.document = { cookie: "toggly-identity=bob; toggly-filter-claims=user" };
  assert.deepEqual(resolveHarnessPreset(), {
    preset: "nonmatching", identity: "bob", role: "user",
  });
  for (const cookie of [
    "toggly-identity=bob; toggly-filter-claims=admin",
    "toggly-identity=alice; toggly-filter-claims=arbitrary",
    "toggly-filter-claims=admin",
    "toggly-identity=alice",
  ]) {
    global.document.cookie = cookie;
    assert.equal(resolveHarnessPreset().role, undefined);
  }
  for (const [search, cookie] of [
    ["?identity=alice", "toggly-filter-claims=admin"],
    ["?identity=alice", "toggly-identity=bob; toggly-filter-claims=admin"],
    ["", "demo-identity=alice; toggly-filter-claims=admin"],
    ["?identity=bob", "toggly-identity=alice; toggly-filter-claims=admin"],
  ]) {
    global.window.location.search = search;
    global.document.cookie = cookie;
    const resolved = resolveHarnessPreset();
    assert.equal(resolved.role, undefined);
    assert.equal(resolved.identity, search === "?identity=bob" ? "bob" : "alice");
  }
});
