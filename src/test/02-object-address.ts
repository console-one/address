// ─────────────────────────────────────────────────────────────────────────
// ObjectAddress: anchor (mandatory, immutable), secondary dims, set/get/
// remove, equals, parse/stringify, fork (subset / from-string / from-rel).
// ─────────────────────────────────────────────────────────────────────────

import {
  Address,
  ObjectAddress,
  ObjectAddressImpl,
  DefaultDimension,
  dims,
  RelativeObjectAddressImpl,
} from '../index.js';

export default async (test: (name: string, body: (validator: any) => any) => any) => {
  await test('toString joins anchor and secondaries with semicolons', async (validator: any) => {
    const a = new ObjectAddressImpl({ dim: 'user', path: '/u/42', version: 3 });
    a.set({ dim: 'org', path: '/o/acme' });
    a.set({ dim: 'env', path: '/prod', order: 1 });
    return validator.expect(a.toString()).toLookLike('user:/u/42@3;env:/prod;org:/o/acme');
  });

  await test('isRoot returns true for anchor dim, isVersioned reflects @v', async (validator: any) => {
    const a = new ObjectAddressImpl({ dim: 'user', path: '/u/42', version: 3 });
    return validator.expect({
      rootUser: a.isRoot('user'),
      rootOrg: a.isRoot('org'),
      versioned: a.isVersioned(),
    }).toLookLike({ rootUser: true, rootOrg: false, versioned: true });
  });

  await test('anchor is immutable: set() with a different dim/path throws', async (validator: any) => {
    const a = new ObjectAddressImpl({ dim: 'x', path: 'root' });
    let threw = false;
    try {
      a.set({ dim: 'y', path: 'p', order: 0 });
    } catch (e: any) {
      threw = /Anchor.*immutable/i.test(e?.message ?? '');
    }
    return validator.expect(threw).toLookLike(true);
  });

  await test('has/remove operate on secondary dims (anchor refuses removal)', async (validator: any) => {
    const b = new ObjectAddressImpl([
      { dim: 'a', path: '1' },
      { dim: 'b', path: '2' },
    ]);
    return validator.expect({
      hasB: b.has('b'),
      removeAnchor: b.remove('a'),
      removeB: b.remove('b'),
      hasBAfter: b.has('b'),
    }).toLookLike({
      hasB: true,
      removeAnchor: false,
      removeB: true,
      hasBAfter: false,
    });
  });

  await test('equals compares structurally (set order independent)', async (validator: any) => {
    const a = new ObjectAddressImpl([
      { dim: 'user', path: '/u/1', version: 2 },
      { dim: 'org', path: '/o/acme' },
    ]);
    const b = ObjectAddressImpl.parse('user:/u/1@2;org:/o/acme');
    return validator.expect(a.equals(b)).toLookLike(true);
  });

  await test('parse single token + dimensions + iterator', async (validator: any) => {
    const multi = ObjectAddressImpl.parse('user:/u/42@2;org:/o/acme;env:/prod@1');
    const seen: string[] = [];
    for (const r of multi) seen.push(r.dim);
    return validator.expect({
      dims: multi.dimensions(),
      iter: seen,
    }).toLookLike({
      dims: ['user', 'org', 'env'],
      iter: ['user', 'org', 'env'],
    });
  });

  await test('fork() with a subset of dims keeps only those', async (validator: any) => {
    const base = ObjectAddressImpl.parse('user:/u/1@2;org:/o/acme;env:/prod@1');
    const subset = base.fork(dims('env', 'user'));
    return validator.expect(subset.dimensions()).toLookLike(['env', 'user']);
  });

  await test('fork(string) creates a new anchor with default dim', async (validator: any) => {
    const base = ObjectAddressImpl.parse('user:/u/1');
    const forked = base.fork('/some/path');
    return validator.expect(forked.toString()).toLookLike(`${DefaultDimension}:/some/path`);
  });

  await test('fork from RelativeObjectAddress projects to those dims', async (validator: any) => {
    const base = ObjectAddressImpl.parse('user:/u/1;org:/o/acme;env:/prod');
    const rel = RelativeObjectAddressImpl.create(
      { dim: 'user', path: 'ignored' },
      { dim: 'env', path: 'ignored' },
    );
    const forked = base.fork(rel);
    return validator.expect(forked.dimensions()).toLookLike(['user', 'env']);
  });

  await test('fromJSON: single, array, and map shapes all yield ObjectAddress', async (validator: any) => {
    const single = ObjectAddressImpl.fromJSON({ dim: 'x', path: 'y', version: 1 });
    const arr = ObjectAddressImpl.fromJSON([
      { dim: 'a', path: '1' },
      { dim: 'b', path: '2' },
    ]);
    const map = ObjectAddressImpl.fromJSON({
      a: { path: '1' },
      b: { path: '2', version: 9 },
    });
    return validator.expect({
      single: single.toString(),
      arrDims: arr.dimensions(),
      mapStr: map.toString(),
    }).toLookLike({
      single: 'x:y@1',
      arrDims: ['a', 'b'],
      mapStr: 'a:1;b:2@9',
    });
  });

  await test('getRoots returns defensive copies', async (validator: any) => {
    const addr = new ObjectAddressImpl({ dim: 'a', path: '1' });
    const roots = addr.getRoots();
    roots[0].path = 'mutated';
    return validator.expect(addr.toString()).toLookLike('a:1');
  });

  await test('setParentPayload + getParent stores ancillary data per dim', async (validator: any) => {
    const p = ObjectAddressImpl.parse('user:/u/1');
    p.setParentPayload('user', { id: 'p1' });
    return validator.expect(p.getParent('user')).toLookLike({ id: 'p1' });
  });

  await test('Address.describes vs ObjectAddress.describes', async (validator: any) => {
    const p = ObjectAddressImpl.parse('user:/u/1');
    return validator.expect({
      isAddrFromAnchor: Address.describes(p.anchor()),
      isAddrFromEmpty: Address.describes({}),
      isOAFromImpl: ObjectAddress.describes(p),
      isOAFromEmpty: ObjectAddress.describes({}),
    }).toLookLike({
      isAddrFromAnchor: true,
      isAddrFromEmpty: false,
      isOAFromImpl: true,
      isOAFromEmpty: false,
    });
  });
};
