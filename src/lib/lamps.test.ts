import { describe, expect, it } from 'vitest'
import { lampDisplay } from './lamps'

describe('lamp display', () => {
  it('uses two lamps for dual flash', () => {
    expect(lampDisplay('dual', null)).toEqual({ slots: 2, lit: 0, label: '揀相測光' })
    expect(lampDisplay('dual', 'off')).toEqual({ slots: 2, lit: 0, label: '唔使閃' })
    expect(lampDisplay('dual', 'low')).toEqual({ slots: 2, lit: 1, label: '一段光' })
    expect(lampDisplay('dual', 'backlit')).toEqual({ slots: 2, lit: 1, label: '一段光' })
    expect(lampDisplay('dual', 'high')).toEqual({ slots: 2, lit: 2, label: '全開閃' })
    expect(lampDisplay('dual', 'very-dark')).toEqual({ slots: 2, lit: 2, label: '全開閃' })
  })

  it('uses one lamp for single flash', () => {
    expect(lampDisplay('single', null)).toEqual({ slots: 1, lit: 0, label: '揀相測光' })
    expect(lampDisplay('single', 'off')).toEqual({ slots: 1, lit: 0, label: '唔使閃' })
    expect(lampDisplay('single', 'on')).toEqual({ slots: 1, lit: 1, label: '開閃燈' })
    expect(lampDisplay('single', 'very-dark')).toEqual({ slots: 1, lit: 1, label: '開閃燈' })
    expect(lampDisplay('single', 'backlit')).toEqual({ slots: 1, lit: 1, label: '開閃燈' })
  })
})