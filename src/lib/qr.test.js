import { test } from 'node:test'
import assert from 'node:assert/strict'
import { crc16, decodeHousehold, encodeHousehold, encodeMember, qrVersion } from './qr.js'
import { followUpCandidate } from './household-model.js'

const patientId = 'a1111111-1111-4111-8111-111111111111'

test('QR roundtrip carries one member or a whole household', () => {
  const one = encodeMember({ householdCode: 'K7-4F2', memberCode: 'M1', age: 34, sex: 'female' })
  assert.equal(one, `niramaya:v1|K7-4F2|M1:34:female|${crc16('niramaya:v1|K7-4F2|M1:34:female')}`)
  assert.deepEqual(decodeHousehold(one).members, [{ memberCode: 'M1', age: 34, sex: 'female' }])
  const whole = encodeHousehold({
    householdCode: 'K7-4F2',
    members: [{ memberCode: 'M1', age: 34, sex: 'female' }, { memberCode: 'M2', age: 4, sex: 'male' }]
  })
  const decoded = decodeHousehold(whole)
  assert.equal(decoded.householdCode, 'K7-4F2')
  assert.deepEqual(decoded.members.map(member => member.memberCode), ['M1', 'M2'])
})

test('QR 2 and QR 3 are the same household; QR 4 is a different household', () => {
  const two = decodeHousehold(encodeMember({ householdCode: 'K7-4F2', memberCode: 'M1', age: 34, sex: 'female' }))
  const three = decodeHousehold(encodeMember({ householdCode: 'K7-4F2', memberCode: 'M2', age: 4, sex: 'male' }))
  const four = decodeHousehold(encodeMember({ householdCode: 'R2-9QD', memberCode: 'M1', age: 27, sex: 'female' }))
  assert.equal(two.householdCode, three.householdCode)
  assert.notEqual(two.members[0].memberCode, three.members[0].memberCode)
  assert.notEqual(two.householdCode, four.householdCode)
})

test('tampered, malformed, oversized and unknown-version payloads are rejected', () => {
  const valid = encodeMember({ householdCode: 'K7-4F2', memberCode: 'M1', age: 34, sex: 'female' })
  assert.throws(() => decodeHousehold(valid.replace('34', '35')), /Checksum/)
  const malformed = 'niramaya:v1|K7-4F2|M1:34'
  assert.throws(() => decodeHousehold(`${malformed}|${crc16(malformed)}`), /Malformed/)
  assert.throws(() => decodeHousehold('niramaya:v1|K7-4F2|M1:34:female|0000'), /Checksum/)
  assert.throws(() => decodeHousehold('not-a-card'), /Not a Niramaya/)
  assert.throws(() => decodeHousehold('x'.repeat(601)), /too large/)
  const body = `${qrVersion.replace('v1', 'v9')}|K7-4F2|M1:34:female`
  assert.throws(() => decodeHousehold(`${body}|${crc16(body)}`), /version/)
  assert.throws(() => encodeHousehold({ householdCode: 'bad', members: [] }), /household code/)
  assert.throws(() => encodeMember({ householdCode: 'K7-4F2', memberCode: 'M1', age: 34, sex: 'unknown' }), /member details/)
})

test('follow-up only links an open case for the same patient within 7 days', () => {
  const now = Date.parse('2026-12-14T12:00:00.000Z')
  const cases = [
    { id: 'c1', patient_id: patientId, status: 'open', created_at: '2026-12-12T12:00:00.000Z' },
    { id: 'c2', patient_id: patientId, status: 'open', created_at: '2026-12-13T12:00:00.000Z' }
  ]
  assert.equal(followUpCandidate(cases, patientId, now).id, 'c2')
  assert.equal(followUpCandidate([{ ...cases[0], created_at: '2026-12-01T12:00:00.000Z' }], patientId, now), null)
  assert.equal(followUpCandidate([{ ...cases[0], status: 'review_completed' }], patientId, now), null)
  assert.equal(followUpCandidate(cases, 'b1111111-1111-4111-8111-111111111111', now), null)
})
