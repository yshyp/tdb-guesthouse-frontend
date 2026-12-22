import { describe, expect, it } from 'vitest'
import { pickText } from './localized'

const name = { en: 'Pamba Guest House', ml: 'പമ്പ ഗസ്റ്റ് ഹൗസ്' }

describe('pickText', () => {
  it('picks Malayalam for ml and ml-IN', () => {
    expect(pickText(name, 'ml')).toEqual({ value: 'പമ്പ ഗസ്റ്റ് ഹൗസ്', lang: 'ml' })
    expect(pickText(name, 'ml-IN')).toEqual({ value: 'പമ്പ ഗസ്റ്റ് ഹൗസ്', lang: 'ml' })
  })

  it('picks English for English', () => {
    expect(pickText(name, 'en-IN')).toEqual({ value: 'Pamba Guest House', lang: 'en' })
  })

  it('falls back to English, marked as English, when Malayalam is missing', () => {
    expect(pickText({ en: 'New Guest House', ml: ' ' }, 'ml')).toEqual({ value: 'New Guest House', lang: 'en' })
  })
})
