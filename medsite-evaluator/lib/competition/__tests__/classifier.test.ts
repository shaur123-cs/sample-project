// classifier.test.ts
// Run with: npx jest lib/competition/__tests__/classifier.test.ts
// (Requires jest + ts-jest: npm install -D jest ts-jest @types/jest)

import { classifyPlace } from '../classifier'
import type { RawPlace } from '../types'

const SUBTYPE = 'Physical Therapy / Rehab'

function makePlace(overrides: Partial<RawPlace>): RawPlace {
  return {
    id: 'test',
    name: overrides.name ?? 'Test Place',
    lat: 34.0,
    lng: -84.0,
    source: 'osm',
    ...overrides,
  }
}

describe('PT classifier', () => {
  // -- DIRECT cases --
  test('PT Solutions Physical Therapy -> DIRECT HIGH', () => {
    const r = classifyPlace(makePlace({ name: 'PT Solutions Physical Therapy' }), SUBTYPE, 2.0)
    expect(r.relationship).toBe('DIRECT')
    expect(r.confidence).toBe('HIGH')
  })

  test('ATI Physical Therapy -> DIRECT', () => {
    const r = classifyPlace(makePlace({ name: 'ATI Physical Therapy' }), SUBTYPE, 1.5)
    expect(r.relationship).toBe('DIRECT')
  })

  test('BenchMark Physical Therapy -> DIRECT', () => {
    const r = classifyPlace(makePlace({ name: 'BenchMark Physical Therapy' }), SUBTYPE, 3.0)
    expect(r.relationship).toBe('DIRECT')
  })

  test('Results Physiotherapy -> DIRECT', () => {
    const r = classifyPlace(makePlace({ name: 'Results Physiotherapy' }), SUBTYPE, 2.5)
    expect(r.relationship).toBe('DIRECT')
  })

  test('OSM healthcare=physiotherapist -> DIRECT HIGH', () => {
    const r = classifyPlace(makePlace({ name: 'Local PT Clinic', osmTags: { healthcare: 'physiotherapist' } }), SUBTYPE, 1.0)
    expect(r.relationship).toBe('DIRECT')
    expect(r.confidence).toBe('HIGH')
  })

  test('Google primaryType=physiotherapist -> DIRECT HIGH', () => {
    const r = classifyPlace(makePlace({ name: 'Some PT Place', primaryType: 'physiotherapist', source: 'google' }), SUBTYPE, 1.0)
    expect(r.relationship).toBe('DIRECT')
    expect(r.confidence).toBe('HIGH')
  })

  // -- IRRELEVANT cases --
  test('Pure Barre -> IRRELEVANT', () => {
    const r = classifyPlace(makePlace({ name: 'Pure Barre' }), SUBTYPE, 1.0)
    expect(r.relationship).toBe('IRRELEVANT')
  })

  test('Peachtree Immediate Care (urgent_care_facility) -> IRRELEVANT', () => {
    const r = classifyPlace(makePlace({ name: 'Peachtree Immediate Care', primaryType: 'urgent_care_facility', source: 'google' }), SUBTYPE, 2.0)
    expect(r.relationship).toBe('IRRELEVANT')
  })

  test('Peachtree Immediate Care (name match) -> IRRELEVANT', () => {
    const r = classifyPlace(makePlace({ name: 'Peachtree Immediate Care' }), SUBTYPE, 2.0)
    expect(r.relationship).toBe('IRRELEVANT')
  })

  test('Derm Clinic M.D. -> IRRELEVANT', () => {
    const r = classifyPlace(makePlace({ name: 'Derm Clinic M.D.' }), SUBTYPE, 1.5)
    expect(r.relationship).toBe('IRRELEVANT')
  })

  test('CPM OB-GYN -> IRRELEVANT', () => {
    const r = classifyPlace(makePlace({ name: 'CPM OB-GYN' }), SUBTYPE, 2.0)
    expect(r.relationship).toBe('IRRELEVANT')
  })

  test('Cardiac Care Center -> IRRELEVANT (cardiac name phrase)', () => {
    const r = classifyPlace(makePlace({ name: 'Cardiac Care Center of Georgia' }), SUBTYPE, 3.0)
    expect(r.relationship).toBe('IRRELEVANT')
  })

  test('Kidney Care Center -> IRRELEVANT', () => {
    const r = classifyPlace(makePlace({ name: 'Kidney Care Center of Georgia' }), SUBTYPE, 4.0)
    expect(r.relationship).toBe('IRRELEVANT')
  })

  test('Activate IV and Cryotherapy -> IRRELEVANT', () => {
    const r = classifyPlace(makePlace({ name: 'Activate IV and Cryotherapy LLC' }), SUBTYPE, 1.0)
    expect(r.relationship).toBe('IRRELEVANT')
  })

  test('Google type dermatologist -> IRRELEVANT', () => {
    const r = classifyPlace(makePlace({ name: 'Skin Doc', primaryType: 'dermatologist', source: 'google' }), SUBTYPE, 2.0)
    expect(r.relationship).toBe('IRRELEVANT')
  })

  // -- NOT DIRECT cases --
  test('Barbour Orthopaedics & Spine -> REFERRAL (not DIRECT)', () => {
    const r = classifyPlace(makePlace({ name: 'Barbour Orthopaedics & Spine' }), SUBTYPE, 1.0)
    expect(r.relationship).not.toBe('DIRECT')
    expect(['REFERRAL', 'INDIRECT', 'UNKNOWN']).toContain(r.relationship)
  })

  test('Generic medical_clinic with no PT evidence -> UNKNOWN (not DIRECT)', () => {
    const r = classifyPlace(makePlace({ name: 'Northside Medical', primaryType: 'medical_clinic', source: 'google' }), SUBTYPE, 2.0)
    expect(r.relationship).not.toBe('DIRECT')
  })

  test('Family Medicine office -> IRRELEVANT or UNKNOWN (not DIRECT)', () => {
    const r = classifyPlace(makePlace({ name: 'Cumming Family Medicine' }), SUBTYPE, 2.0)
    expect(r.relationship).not.toBe('DIRECT')
  })

  // -- Integration test --
  test('Integration: 10 mixed providers -> directCount = 3', () => {
    const providers = [
      makePlace({ name: 'PT Solutions Physical Therapy' }),
      makePlace({ name: 'ATI Physical Therapy' }),
      makePlace({ name: 'Cumming PT Center', osmTags: { healthcare: 'physiotherapist' } }),
      makePlace({ name: 'Total Joint Specialists' }),
      makePlace({ name: 'Barbour Orthopaedics & Spine' }),
      makePlace({ name: 'Cumming Chiropractic' }),
      makePlace({ name: 'Peachtree Immediate Care', primaryType: 'urgent_care_facility', source: 'google' }),
      makePlace({ name: 'Derm Clinic M.D.' }),
      makePlace({ name: 'CPM OB-GYN' }),
      makePlace({ name: 'Pure Barre' }),
    ]
    const classified = providers.map(p => classifyPlace(p, SUBTYPE, 2.0))
    const directCount = classified.filter(c => c.relationship === 'DIRECT' && c.confidenceScore >= 0.55).length
    expect(directCount).toBe(3)
  })
})
