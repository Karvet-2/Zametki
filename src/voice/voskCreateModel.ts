import * as VoskNS from 'vosk-browser'
import VoskDefault from 'vosk-browser'

type CreateModelFn = typeof import('vosk-browser').createModel

function resolveCreateModel(): CreateModelFn {
  const candidates: unknown[] = [
    VoskNS.createModel,
    (VoskNS as { default?: { createModel?: CreateModelFn } }).default?.createModel,
    (VoskDefault as { createModel?: CreateModelFn })?.createModel,
  ]
  for (const fn of candidates) {
    if (typeof fn === 'function') return fn as CreateModelFn
  }
  throw new Error('vosk-browser: createModel is not a function')
}

export const createModel = resolveCreateModel()
