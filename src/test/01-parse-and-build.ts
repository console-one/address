// ─────────────────────────────────────────────────────────────────────────
// Address parse / stringify / build round-trips, plus AddressLike describe.
// ─────────────────────────────────────────────────────────────────────────

import { Address, AddressBuilder, AddressLike, DefaultDimension } from '../index.js';

export default async (test: (name: string, body: (validator: any) => any) => any) => {
  await test('AddressBuilder.create().addPath().buildRef() defaults dim, leaves version unset', async (validator: any) => {
    const a = AddressBuilder.create().addPath('/x').buildRef();
    return validator.expect({
      dim: a.dim,
      path: a.path,
      hasVersion: a.version !== undefined,
    }).toLookLike({ dim: DefaultDimension, path: '/x', hasVersion: false });
  });

  await test('Address.create produces a tagged record', async (validator: any) => {
    const r = Address.create({ dim: 'user', path: '/u/1', version: 2 });
    return validator.expect(r).toLookLike({
      type: 'address', dim: 'user', path: '/u/1', version: 2,
    });
  });

  await test('Address.parse handles dim:path@version', async (validator: any) => {
    const parsed = Address.parse('user:/a/b@3');
    return validator.expect(parsed).toLookLike({
      type: 'address', dim: 'user', path: '/a/b', version: 3,
    });
  });

  await test('Address.parse defaults dim when missing', async (validator: any) => {
    const a = Address.parse('/a/b');
    return validator.expect(a.dim).toLookLike(DefaultDimension);
  });

  await test('Address.parse handles dim:path with no version', async (validator: any) => {
    const a = Address.parse('tenant:root');
    return validator.expect(a).toLookLike({
      type: 'address', dim: 'tenant', path: 'root',
    });
  });

  await test('Address.stringify(parse(s)) round-trips', async (validator: any) => {
    return validator
      .expect(Address.stringify(Address.parse('user:/x@2')))
      .toLookLike('user:/x@2');
  });

  await test('AddressLike.describes recognizes path-shaped objects', async (validator: any) => {
    return validator.expect({
      hasPath: AddressLike.describes({ path: '/a' }),
      noPath: AddressLike.describes({ foo: 1 }),
      nullCheck: AddressLike.describes(null),
      arrayCheck: AddressLike.describes([{ path: '/a' }]),
    }).toLookLike({
      hasPath: true, noPath: false, nullCheck: false, arrayCheck: false,
    });
  });

  await test('AddressBuilder carries an explicit order through', async (validator: any) => {
    const built = AddressBuilder.create()
      .addDimension('user')
      .addPath('/u/1')
      .addOrder(2)
      .build();
    return validator.expect(built.order).toLookLike(2);
  });
};
