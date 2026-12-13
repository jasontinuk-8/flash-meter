import { describe, expect, it } from 'vitest'
import { lampDisplay } from './lamps'

describe('lamp display', () => {
  it('uses two lamps for dual flash', () => {
    expect(lampDisplay('dual', null)).toEqual({ slots: 2, lit: 0, pulse: false, label: '揀相測光' })
    expect(lampDisplay('dual', 'off')).toEqual({ slots: 2, lit: 0, pulse: false, label: '唔使閃' })
    expect(lampDisplay('dual', 'low')).toEqual({ slots: 2, lit: 1, pulse: false, label: '一段光' })
    expect(lampDisplay('dual', 'high')).toEqual({ slots: 2, lit: 2, pulse: false, label: '全開閃' })
    expect(lampDisplay('dual', 'very-dark')).toEqual({ slots: 2, lit: 2, pulse: false, label: '全開閃' })
  })

  it('pulses lit lamps when the scene is backlit, and blinks the first lamp for fill flash', () => {
    expect(lampDisplay('dual', 'off', true)).toEqual({ slots: 2, lit: 1, pulse: true, label: '唔使閃' })
    expect(lampDisplay('dual', 'backlit')).toEqual({ slots: 2, lit: 1, pulse: true, label: '唔使閃' })
    expect(lampDisplay('dual', 'low', true)).toEqual({ slots: 2, lit: 1, pulse: true, label: '一段光' })
    expect(lampDisplay('dual', 'high', true)).toEqual({ slots: 2, lit: 2, pulse: true, label: '全開閃' })
    expect(lampDisplay('dual', 'low', false).pulse).toBe(false)
  })

  it('uses one lamp for single flash', () => {
    expect(lampDisplay('single', null)).toEqual({ slots: 1, lit: 0, pulse: false, label: '揀相測光' })
    expect(lampDisplay('single', 'off')).toEqual({ slots: 1, lit: 0, pulse: false, label: '唔使閃' })
    expect(lampDisplay('single', 'on')).toEqual({ slots: 1, lit: 1, pulse: false, label: '開閃燈' })
    expect(lampDisplay('single', 'very-dark')).toEqual({ slots: 1, lit: 1, pulse: false, label: '開閃燈' })
  })

  it('blinks the single lamp for backlit fill and for an already-lit backlit scene', () => {
    expect(lampDisplay('single', 'backlit')).toEqual({ slots: 1, lit: 1, pulse: true, label: '唔使閃' })
    expect(lampDisplay('single', 'off', true)).toEqual({ slots: 1, lit: 1, pulse: true, label: '唔使閃' })
    expect(lampDisplay('single', 'on', true)).toEqual({ slots: 1, lit: 1, pulse: true, label: '開閃燈' })
  })
})