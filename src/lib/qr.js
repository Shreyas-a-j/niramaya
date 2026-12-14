import { householdCodePattern, memberCodePattern, memberLimit, sexes } from './household-model.js'

export const qrVersion = 'niramaya:v1'

export function crc16(text) {
  let crc = 0xffff
  for (const byte of new TextEncoder().encode(text)) {
    crc ^= byte << 8
    for (let bit = 0; bit < 8; bit++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff
  }
  return crc.toString(16).toUpperCase().padStart(4, '0')
}

export function encodeHousehold({ householdCode, members }) {
  const code = String(householdCode ?? '').trim().toUpperCase()
  if (!householdCodePattern.test(code)) throw new Error('Invalid household code.')
  if (!Array.isArray(members) || members.length < 1 || members.length > memberLimit) {
    throw new Error(`A household card carries 1 to ${memberLimit} members.`)
  }
  const body = `${qrVersion}|${code}|${members.map(member => {
    const memberCode = String(member.memberCode ?? '').trim().toUpperCase()
    const age = Number(member.age)
    const sex = String(member.sex ?? '').toLowerCase()
    if (!memberCodePattern.test(memberCode) || !Number.isInteger(age) || age < 0 || age > 120 || !sexes.includes(sex)) {
      throw new Error('Invalid member details.')
    }
    return `${memberCode}:${age}:${sex}`
  }).join(',')}`
  return `${body}|${crc16(body)}`
}

export const encodeMember = ({ householdCode, memberCode, age, sex }) =>
  encodeHousehold({ householdCode, members: [{ memberCode, age, sex }] })

export function decodeHousehold(text) {
  const value = String(text ?? '').trim()
  if (value.length > 600) throw new Error('QR payload is too large.')
  const last = value.lastIndexOf('|')
  if (last < 1) throw new Error('Not a Niramaya family card.')
  const body = value.slice(0, last), checksum = value.slice(last + 1).toUpperCase()
  if (crc16(body) !== checksum) throw new Error('Checksum failed. The code may be damaged.')
  const [version, code, memberPart, extra] = body.split('|')
  if (extra !== undefined) throw new Error('Not a Niramaya family card.')
  if (version !== qrVersion) throw new Error('Unsupported card version.')
  if (!householdCodePattern.test(code)) throw new Error('Invalid household code.')
  const members = String(memberPart ?? '').split(',').map(entry => {
    const parts = entry.split(':')
    if (parts.length !== 3) throw new Error('Malformed member list.')
    const memberCode = parts[0].toUpperCase(), age = Number(parts[1]), sex = parts[2].toLowerCase()
    if (!memberCodePattern.test(memberCode) || !Number.isInteger(age) || age < 0 || age > 120 || !sexes.includes(sex)) {
      throw new Error('Malformed member list.')
    }
    return { memberCode, age, sex }
  })
  if (!members.length || members.length > memberLimit) throw new Error('Malformed member list.')
  if (new Set(members.map(member => member.memberCode)).size !== members.length) throw new Error('Duplicate member code.')
  return { version, householdCode: code, members, checksum }
}

export const isCardPayload = text => String(text ?? '').trim().startsWith(`${qrVersion}|`)
