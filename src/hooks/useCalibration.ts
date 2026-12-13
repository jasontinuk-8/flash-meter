import { useEffect, useState } from 'react'
import {
  addSample,
  clearSamples,
  loadCalibration,
  removeSample,
  samplesFor,
  saveCalibration,
  type CalibrationStore,
  type NewCalibrationSample,
} from '../lib/calibrate'

function safeStorage(): Storage | null {
  try {
    if (typeof localStorage === 'undefined') return null
    return localStorage
  } catch {
    return null
  }
}

export function useCalibration() {
  const [store, setStore] = useState<CalibrationStore>(() => loadCalibration(safeStorage()))

  useEffect(() => {
    const storage = safeStorage()
    if (!storage) return
    try {
      saveCalibration(storage, store)
    } catch {
      /* Private mode can reject writes. Samples stay in this session. */
    }
  }, [store])

  return {
    samplesFor(profileId: string) {
      return samplesFor(store, profileId)
    },
    add(profileId: string, sample: NewCalibrationSample) {
      setStore((current) => addSample(current, profileId, sample))
    },
    remove(profileId: string, sampleId: string) {
      setStore((current) => removeSample(current, profileId, sampleId))
    },
    clear(profileId: string) {
      setStore((current) => clearSamples(current, profileId))
    },
  }
}
