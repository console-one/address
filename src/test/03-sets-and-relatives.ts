// ─────────────────────────────────────────────────────────────────────────
// AddressSet, RelativeAddressSet, RelativeObjectAddress, Addressed,
// Addressable.
// ─────────────────────────────────────────────────────────────────────────

import {
  AddressSet,
  RelativeAddressSet,
  RelativeObjectAddress,
  RelativeObjectAddressImpl,
  Addressed,
  Addressable,
  DefaultDimension,
} from '../index.js';

export default async (test: (name: string, body: (validator: any) => any) => any) => {
  await test('AddressSet.create indexes by dim and tags as addressset', async (validator: any) => {
    const set = AddressSet.create([
      { dim: 'user', path: '/u/1' },
      { dim: 'org', path: '/o/2', version: 9 },
    ]);
    return validator.expect({
      type: set.type,
      orgVersion: set.addresses['org'].version,
      describesYes: AddressSet.describes(set),
      describesNo: AddressSet.describes({}),
    }).toLookLike({
      type: 'addressset',
      orgVersion: 9,
      describesYes: true,
      describesNo: false,
    });
  });

  await test('Addressed.create returns an object with a parsed address', async (validator: any) => {
    type User = Addressed<'User', { username: string }>;
    const u: User = Addressed.create('User', { username: 'ada' }, [
      { dim: 'user', path: '/u/ada', version: 1, parent: { id: 'u1' } },
      { dim: 'org', path: '/o/eng' },
    ]);
    return validator.expect({
      type: u.type,
      username: u.username,
      addrStr: u.address.toString(),
      parentForUser: u.address.getParent('user'),
    }).toLookLike({
      type: 'User',
      username: 'ada',
      addrStr: 'user:/u/ada@1;org:/o/eng',
      parentForUser: { id: 'u1' },
    });
  });

  await test('Addressable.create from string and Addressable.getAddress', async (validator: any) => {
    const tagged = Addressable.create({ name: 'thing' }, 'user:/u/42');
    const addr = Addressable.getAddress(tagged as any);
    return validator.expect({
      describes: Addressable.describes(tagged),
      addrStr: addr.toString(),
    }).toLookLike({ describes: true, addrStr: 'user:/u/42' });
  });

  await test('Addressable.getAddress with id-fallback uses default dim', async (validator: any) => {
    const tagged = Addressable.create({ name: 'other' }, { dim: 'user', path: '/u/99' });
    const fixed = Addressable.getAddress(tagged as any, () => 'fixed-id');
    return validator.expect(fixed.toString()).toLookLike(`${DefaultDimension}:fixed-id`);
  });

  await test('RelativeAddressSet records the input array verbatim', async (validator: any) => {
    const rels = [
      { dim: 'user', path: '../profile', version: 1 },
      { dim: 'org', path: '../org', version: 2 },
    ];
    const set = RelativeAddressSet.create(rels);
    return validator.expect({
      type: set.type,
      addresses: set.addresses,
      describes: RelativeAddressSet.describes(set),
      describesEmpty: RelativeAddressSet.describes({}),
      describesNull: RelativeAddressSet.describes(null),
    }).toLookLike({
      type: 'relativeaddressset',
      addresses: rels,
      describes: true,
      describesEmpty: false,
      describesNull: false,
    });
  });

  await test('RelativeObjectAddressImpl: set then duplicate-set throws by default', async (validator: any) => {
    const rel = new RelativeObjectAddressImpl();
    rel.set({ dim: 'user', path: '../me' });
    let threw = false;
    try {
      rel.set({ dim: 'user', path: '../second' });
    } catch (e: any) {
      threw = /Two relative paths defined for index: user/i.test(e?.message ?? '');
    }
    return validator.expect(threw).toLookLike(true);
  });

  await test('RelativeObjectAddressImpl: set with overwrite=false replaces', async (validator: any) => {
    const rel = new RelativeObjectAddressImpl();
    rel.set({ dim: 'user', path: '../me' });
    rel.set({ dim: 'user', path: '../second' }, false);
    const userTerm = rel.all().find((t: any) => t.dim === 'user') as any;
    return validator.expect(userTerm.path).toLookLike('../second');
  });

  await test('RelativeObjectAddressImpl: all() returns defensive copy', async (validator: any) => {
    const rel = new RelativeObjectAddressImpl();
    rel.set({ dim: 'user', path: '../me' });
    const all1 = rel.all();
    all1.push({ dim: 'org', path: '../o' } as any);
    return validator.expect(rel.all().length).toLookLike(1);
  });

  await test('RelativeObjectAddress.describes recognizes its impl', async (validator: any) => {
    const rel = new RelativeObjectAddressImpl();
    return validator.expect({
      describes: RelativeObjectAddress.describes(rel),
      describesEmpty: RelativeObjectAddress.describes({}),
      describesNull: RelativeObjectAddress.describes(null),
    }).toLookLike({ describes: true, describesEmpty: false, describesNull: false });
  });
};
