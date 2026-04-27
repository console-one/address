import assert from "node:assert/strict";
import {
  Address,
  AddressBuilder,
  AddressLike,
  AddressSet,
  Addressable,
  Addressed,
  DefaultDimension,
  ObjectAddress,
  ObjectAddressImpl,
  RelativeAddressSet,
  RelativeObjectAddress,
  RelativeObjectAddressImpl,
  dim,
  dims,
} from "./index.js";

console.log("[smoke] @console-one/address");

function caseAddressBuilderAndParse() {
  const a = AddressBuilder.create()
    .addPath("/x")
    .buildRef();
  assert.equal(a.dim, DefaultDimension);
  assert.equal(a.path, "/x");
  assert.equal(a.version, undefined);

  const r = Address.create({ dim: "user", path: "/u/1", version: 2 });
  assert.deepEqual(r, { type: "address", dim: "user", path: "/u/1", version: 2 });

  const parsed = Address.parse("user:/a/b@3");
  assert.deepEqual(parsed, { type: "address", dim: "user", path: "/a/b", version: 3 });

  assert.equal(Address.parse("/a/b").dim, DefaultDimension);
  assert.deepEqual(Address.parse("tenant:root"), { type: "address", dim: "tenant", path: "root" });
  assert.equal(Address.stringify(Address.parse("user:/x@2")), "user:/x@2");

  assert.equal(AddressLike.describes({ path: "/a" }), true);
  assert.equal(AddressLike.describes({ foo: 1 }), false);
  assert.equal(AddressLike.describes(null), false);
  assert.equal(AddressLike.describes([{ path: "/a" }]), false);
}

function caseAddressBuilderCarriesOrder() {
  const built = AddressBuilder.create()
    .addDimension("user")
    .addPath("/u/1")
    .addOrder(2)
    .build();
  assert.equal(built.order, 2);
}

function caseObjectAddressAnchorAndOrder() {
  const addr = new ObjectAddressImpl({ dim: "user", path: "/u/42", version: 3 });
  assert.equal(addr.toString(), "user:/u/42@3");
  assert.equal(addr.isRoot("user"), true);
  assert.equal(addr.isVersioned(), true);

  const a2 = new ObjectAddressImpl({ dim: "user", path: "/u/42" });
  a2.set({ dim: "org", path: "/o/acme" });
  a2.set({ dim: "env", path: "/prod", order: 1 });
  assert.deepEqual(a2.dimensions(), ["user", "env", "org"]);
  assert.equal(a2.toString(), "user:/u/42;env:/prod;org:/o/acme");

  const anchorImmutable = new ObjectAddressImpl({ dim: "x", path: "root" });
  assert.throws(
    () => anchorImmutable.set({ dim: "y", path: "p", order: 0 }),
    /Anchor.*immutable/i
  );
}

function caseObjectAddressMutation() {
  const a = new ObjectAddressImpl({ dim: "user", path: "/u/1" });
  assert.deepEqual(a.get("nope"), a.anchor());

  const b = new ObjectAddressImpl([
    { dim: "a", path: "1" },
    { dim: "b", path: "2" },
  ]);
  assert.equal(b.has("b"), true);
  assert.equal(b.remove("a"), false);
  assert.equal(b.remove("b"), true);
  assert.equal(b.has("b"), false);
  assert.deepEqual(b.dimensions(), ["a"]);
}

function caseEqualsAndParse() {
  const a = new ObjectAddressImpl([
    { dim: "user", path: "/u/1", version: 2 },
    { dim: "org", path: "/o/acme" },
  ]);
  const b = ObjectAddressImpl.parse("user:/u/1@2;org:/o/acme");
  assert.equal(a.equals(b), true);
  assert.equal(a.equals(b, "user", true), true);
  assert.equal(a.equals(b, "user", false), true);

  const single = ObjectAddressImpl.parse("user:/u/42@2");
  assert.deepEqual(single.anchor(), { type: "address", dim: "user", path: "/u/42", version: 2 });

  const multi = ObjectAddressImpl.parse("user:/u/42@2;org:/o/acme;env:/prod@1");
  assert.deepEqual(multi.dimensions(), ["user", "org", "env"]);
  assert.equal(multi.fork([dim("env")]).toString(), "env:/prod@1");
}

function caseFromJSONShapes() {
  const single = ObjectAddressImpl.fromJSON({ dim: "x", path: "y", version: 1 });
  assert.equal(single.toString(), "x:y@1");

  const arr = ObjectAddressImpl.fromJSON([
    { dim: "a", path: "1" },
    { dim: "b", path: "2" },
  ]);
  assert.deepEqual(arr.dimensions(), ["a", "b"]);

  const map = ObjectAddressImpl.fromJSON({
    a: { path: "1" },
    b: { path: "2", version: 9 },
  });
  assert.equal(map.toString(), "a:1;b:2@9");
}

function caseDefensiveCopiesAndParent() {
  const addr = new ObjectAddressImpl({ dim: "a", path: "1" });
  const roots = addr.getRoots();
  roots[0].path = "mutated";
  assert.equal(addr.toString(), "a:1");

  const p = ObjectAddressImpl.parse("user:/u/1");
  p.setParentPayload("user", { id: "p1" });
  assert.deepEqual(p.getParent("user"), { id: "p1" });

  assert.equal(Address.describes(p.anchor()), true);
  assert.equal(Address.describes({}), false);
}

function caseObjectAddressIterator() {
  const addr = ObjectAddressImpl.parse("user:/u/1;org:/o/acme;env:/prod");
  const dimsSeen: string[] = [];
  for (const r of addr) dimsSeen.push(r.dim);
  assert.deepEqual(dimsSeen, ["user", "org", "env"]);
  assert.equal(ObjectAddress.describes(addr), true);
  assert.equal(ObjectAddress.describes({}), false);
}

function caseForkVariants() {
  const base = ObjectAddressImpl.parse("user:/u/1@2;org:/o/acme;env:/prod@1");
  const all = base.fork();
  assert.equal(all.toString(), "user:/u/1@2;org:/o/acme;env:/prod@1");
  assert.notEqual(all, base);

  const subset = base.fork(dims("env", "user"));
  assert.deepEqual(subset.dimensions(), ["env", "user"]);

  const fromString = base.fork("/some/path");
  assert.equal(fromString.toString(), `${DefaultDimension}:/some/path`);

  const fromMap = base.fork({ env: { path: "/staging" } as any });
  assert.equal(fromMap.dimensions().join(","), "env");
}

function caseAddressSet() {
  const set = AddressSet.create([
    { dim: "user", path: "/u/1" },
    { dim: "org", path: "/o/2", version: 9 },
  ]);
  assert.equal(set.type, "addressset");
  assert.equal(AddressSet.describes(set), true);
  assert.equal(AddressSet.describes({}), false);
  assert.equal(set.addresses["org"].version, 9);
}

function caseAddressedHelpers() {
  type User = Addressed<"User", { username: string }>;
  const u: User = Addressed.create("User", { username: "ada" }, [
    { dim: "user", path: "/u/ada", version: 1, parent: { id: "u1" } },
    { dim: "org", path: "/o/eng" },
  ]);
  assert.equal(u.type, "User");
  assert.equal(u.username, "ada");
  assert.equal(u.address.toString(), "user:/u/ada@1;org:/o/eng");
  assert.deepEqual(u.address.getParent("user"), { id: "u1" });
}

function caseAddressableTagging() {
  const fromString = Addressable.create({ name: "thing" }, "user:/u/42");
  assert.equal(Addressable.describes(fromString), true);
  const addrFromStr = Addressable.getAddress(fromString as any);
  assert.equal(addrFromStr.toString(), "user:/u/42");

  const fromObj = Addressable.create({ name: "other" }, { dim: "user", path: "/u/99" });
  assert.equal(Addressable.describes(fromObj), true);
  const fixedID = Addressable.getAddress(fromObj as any, () => "fixed-id");
  assert.equal(fixedID.toString(), `${DefaultDimension}:fixed-id`);
}

function caseRelativeAddressSet() {
  const rels = [
    { dim: "user", path: "../profile", version: 1 },
    { dim: "org", path: "../org", version: 2 },
  ];
  const set = RelativeAddressSet.create(rels);
  assert.equal(set.type, "relativeaddressset");
  assert.deepEqual(set.addresses, rels);
  assert.equal(RelativeAddressSet.describes(set), true);
  assert.equal(RelativeAddressSet.describes({}), false);
  assert.equal(RelativeAddressSet.describes(null), false);
}

function caseRelativeObjectAddressImpl() {
  const rel = new RelativeObjectAddressImpl();
  rel.set("../x");
  assert.equal(rel.has(DefaultDimension as any), true);

  rel.set({ dim: "user", path: "../me" });
  assert.equal(rel.has("user" as any), true);

  assert.throws(
    () => rel.set({ dim: "user", path: "../second" }),
    /Two relative paths defined for index: user/i
  );

  rel.set({ dim: "user", path: "../second" }, false);
  const userTerm = rel.all().find((t: any) => t.dim === "user")!;
  assert.equal((userTerm as any).path, "../second");

  const all1 = rel.all();
  all1.push({ dim: "org", path: "../o" } as any);
  const all2 = rel.all();
  assert.equal(all2.length, 2);

  rel.set({ dim: "org", path: "../o" });
  rel.set({ dim: "env", path: "../e" });
  rel.remove("org" as any);
  const dimsAfter = rel.all().map((t: any) => t.dim ?? DefaultDimension);
  assert.deepEqual(dimsAfter, [DefaultDimension, "user", "env"]);

  assert.throws(() => rel.remove(-1), /Removal index must either be a dimension key/i);
  assert.throws(() => rel.remove(99), /Removal index must either be a dimension key/i);
  assert.throws(() => rel.remove("nope" as any), /No known term has the dimension: nope/i);

  assert.equal(RelativeObjectAddress.describes(rel), true);
  assert.equal(RelativeObjectAddress.describes({}), false);
  assert.equal(RelativeObjectAddress.describes(null), false);

  const built = RelativeObjectAddressImpl.create(
    { dim: "user", path: "../u" },
    "../default"
  );
  const allBuilt = built.all();
  assert.equal(allBuilt.length, 2);
}

function caseForkFromRelativeObjectAddress() {
  const base = ObjectAddressImpl.parse("user:/u/1;org:/o/acme;env:/prod");
  const rel = RelativeObjectAddressImpl.create(
    { dim: "user", path: "ignored" },
    { dim: "env", path: "ignored" }
  );
  const forked = base.fork(rel);
  assert.deepEqual(forked.dimensions(), ["user", "env"]);
}

caseAddressBuilderAndParse();
caseAddressBuilderCarriesOrder();
caseObjectAddressAnchorAndOrder();
caseObjectAddressMutation();
caseEqualsAndParse();
caseFromJSONShapes();
caseDefensiveCopiesAndParent();
caseObjectAddressIterator();
caseForkVariants();
caseAddressSet();
caseAddressedHelpers();
caseAddressableTagging();
caseRelativeAddressSet();
caseRelativeObjectAddressImpl();
caseForkFromRelativeObjectAddress();

console.log("[smoke] ALL OK");
