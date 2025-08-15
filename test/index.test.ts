import { transformSync } from '@babel/core'
import { describe, expect, it } from 'vitest'
import plugin from '../src'

function transform(code: string) {
  const result = transformSync(code, {
    compact: false,
    plugins: [plugin],
  })
  return result?.code?.trim()
}

describe('babel Plugin: Ternary to Optional Chaining', () => {
  describe('logical Expression Transformations', () => {
    it('transforms assignment with member to optional chaining', () => {
      expect(transform(`null === (r = e["x-b"]) || void 0 === r ? void 0 : r[t]`)).toBe(`e["x-b"]?.[t];`)
      expect(transform(`null === (a = n) || void 0 === a ? void 0 : a[t]`)).toBe(`n?.[t];`)
      expect(transform(`null === (t = e.attribs) || void 0 === t ? void 0 : t[r]`)).toBe(`e.attribs?.[r];`)
      expect(transform(`null === (t = n.fB[o]) || void 0 === t ? void 0 : t.keywords`)).toBe(`n.fB[o]?.keywords;`)
    })

    it('transforms complex logical expressions', () => {
      expect(
        transform(`"read" !== permission || null === (a = c.b().d) || void 0 === a || !a.e || _$r(c) || f`),
      ).toBe(`"read" !== permission || !c.b().d?.e || _$r(c) || f;`)
      expect(
        transform(`null == a || null === (t = a.content) || void 0 === t || null === (t = t[0]) || void 0 === t || null === (t = t.content) || void 0 === t || null === (t = t[0]) || void 0 === t ? void 0 : t.value || "";`),
      ).toBe(`a?.content?.[0]?.content?.[0]?.value || "";`)
    })

    it('transforms assignment with function call', () => {
      expect(
        transform(`null === (t = n.getAttributeValue(r, o)) || void 0 === t ? void 0 : t.substr(s).toLowerCase()`),
      ).toBe(`n.getAttributeValue(r, o)?.substr(s).toLowerCase();`)
    })
  })

  describe('basic Ternary Transformations', () => {
    it('transforms null/undefined check ternary to optional member expression', () => {
      expect(transform('null == r ? void 0 : r.id;')).toBe('r?.id;')
      expect(transform('null === obj ? void 0 : obj.prop;')).toBe('obj?.prop;')
      expect(transform('null === obj ? void 0 : obj.prop;')).toBe('obj?.prop;')
      expect(transform('null == t ? void 0 : t.value;')).toBe('t?.value;')
      expect(transform('null == a.b ? void 0 : a.b.c;')).toBe('a.b?.c;')
    })

    it('transforms ternary with function/method calls', () => {
      expect(transform('null == getItemLabel ? void 0 : getItemLabel(item);')).toBe('getItemLabel?.(item);')
      expect(transform('null == obj ? void 0 : obj.method(arg1, arg2, arg3);')).toBe('obj?.method(arg1, arg2, arg3);')
      expect(transform('null == obj().b().e ? void 0 : obj().b().e.d;')).toBe('obj().b().e?.d;')
    })
  })

  describe('nested Conditionals', () => {
    it('transforms nested ternary to optional chain', () => {
      expect(transform('null == a.b ? void 0 : a.b.c;')).toBe('a.b?.c;')
      expect(transform('null == a ? void 0 : null === a.b ? void 0 : null === a.b.c ? void 0 : a.b.c.d;')).toBe('a?.b?.c?.d;')
      expect(transform('null == a ? void 0 : null === a.b ? void 0 : a.b.c(arg);')).toBe('a?.b?.c(arg);')
    })

    it('does not transform if chain is broken', () => {
      expect(transform('null == a ? void 0 : null == x.y ? void 0 : x.y.z;')).toBe('null == a ? void 0 : x.y?.z;')
    })
  })

  describe('non-transforming Patterns', () => {
    it('does not transform logical AND chains', () => {
      expect(transform('obj && obj.prop;')).toBe('obj && obj.prop;')
      expect(transform('callback && callback(result);')).toBe('callback && callback(result);')
    })
  })
})
