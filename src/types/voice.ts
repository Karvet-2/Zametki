export type OfflineVoiceStatus = 'off' | 'loading-model' | 'ready' | 'error'

export type VoiceCommandsSnapshot = {
  enabled: boolean
  status: OfflineVoiceStatus
  listening: boolean
  lastHeard: string | null
  partial: string | null
  error: string | null
  actionHint: string | null
}
