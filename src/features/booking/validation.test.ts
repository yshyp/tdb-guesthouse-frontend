import { describe, expect, it } from 'vitest'
import { maxBookable, normalizePhone, validateBooking } from './validation'

const valid = { name: 'Anil Kumar', phone: '9876543210', email: '', rooms: '2' }

describe('validateBooking', () => {
  it('accepts valid values', () => {
    expect(validateBooking(valid, 8)).toEqual({})
  })

  it('requires a name of at least 2 characters', () => {
    expect(validateBooking({ ...valid, name: '  ' }, 8).name).toBe('nameRequired')
    expect(validateBooking({ ...valid, name: 'A' }, 8).name).toBe('nameTooShort')
  })

  it('requires a 10-digit Indian mobile starting 6-9', () => {
    expect(validateBooking({ ...valid, phone: '' }, 8).phone).toBe('phoneRequired')
    expect(validateBooking({ ...valid, phone: '12345' }, 8).phone).toBe('phoneInvalid')
    expect(validateBooking({ ...valid, phone: '5876543210' }, 8).phone).toBe('phoneInvalid')
    expect(validateBooking({ ...valid, phone: '+91 98765-43210' }, 8).phone).toBeUndefined()
  })

  it('treats email as optional but checks its shape when given', () => {
    expect(validateBooking({ ...valid, email: '' }, 8).email).toBeUndefined()
    expect(validateBooking({ ...valid, email: '  anil@example.com ' }, 8).email).toBeUndefined()
    expect(validateBooking({ ...valid, email: 'anil@' }, 8).email).toBe('emailInvalid')
    expect(validateBooking({ ...valid, email: 'anil example.com' }, 8).email).toBe('emailInvalid')
  })

  it('rejects rooms that are empty, not whole, or below 1', () => {
    expect(validateBooking({ ...valid, rooms: '' }, 8).rooms).toBe('roomsRequired')
    expect(validateBooking({ ...valid, rooms: '1.5' }, 8).rooms).toBe('roomsInvalid')
    expect(validateBooking({ ...valid, rooms: '0' }, 8).rooms).toBe('roomsInvalid')
  })

  it('rejects more rooms than remaining', () => {
    expect(validateBooking({ ...valid, rooms: '3' }, 2).rooms).toBe('roomsTooMany')
    expect(validateBooking({ ...valid, rooms: '2' }, 2).rooms).toBeUndefined()
  })

  it('caps one booking at 10 rooms even when more remain', () => {
    expect(maxBookable(20)).toBe(10)
    expect(validateBooking({ ...valid, rooms: '11' }, 20).rooms).toBe('roomsTooMany')
  })
})

describe('normalizePhone', () => {
  it('strips separators and the +91 / 0 prefix', () => {
    expect(normalizePhone('+91 98765 43210')).toBe('9876543210')
    expect(normalizePhone('09876543210')).toBe('9876543210')
    expect(normalizePhone('9876543210')).toBe('9876543210')
  })
})
