export const AUDIO_PRESETS = [
  { label: 'Chimes', path: 'C:\\Windows\\Media\\chimes.wav' },
  { label: 'Ding',   path: 'C:\\Windows\\Media\\ding.wav'   },
  { label: 'Chord',  path: 'C:\\Windows\\Media\\chord.wav'  },
] as const

export type AudioPreset = typeof AUDIO_PRESETS[number]

export function labelForPath(path: string): string {
  return AUDIO_PRESETS.find(p => p.path === path)?.label ?? 'Custom audio'
}
