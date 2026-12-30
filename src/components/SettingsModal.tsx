import { useEffect, useRef, useState } from 'react'
import {
  Camera,
  Copy,
  Download,
  Moon,
  Settings,
  Sun,
  Sunset,
  Upload,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import {
  setMusicVolume,
  setPhotoMode,
  setSettingsOpen,
  setTimeOfDay,
  setVoiceVolume,
  toggleMusicMuted,
  toggleVoiceMuted,
  useAppSettings,
  type TimeOfDay,
} from '../hooks/useAppSettings'
import {
  AVATAR_STORAGE_KEY,
  BIO_STORAGE_KEY,
  MAX_BIO_LENGTH,
  ONLINE_SECONDS_STORAGE_KEY,
  loadLocalBio,
  sanitizeBio,
  setLocalBio,
} from '../hooks/usePlayerSync'
import {
  INVENTORY_MAX_SLOTS,
  INVENTORY_STORAGE_KEY,
  MONEY_STORAGE_KEY,
} from '../hooks/useGameEconomy'
import { copyTextWithFallback } from './InAppBrowserBanner'
import { usePwaInstall } from '../hooks/usePwaInstall'

const TRANSFER_PREFIX = 'KUKPS1:'
const PLAYER_NAME_KEY = 'kukps-player-name'

interface TransferPayload {
  v: 1
  data: {
    money?: number
    inventory?: unknown[]
    avatarConfig?: Record<string, unknown>
    bio?: string
    onlineSeconds?: number
    playerName?: string
  }
}

function encodeUtf8Base64(text: string): string {
  const bytes = new TextEncoder().encode(text)
  let binary = ''
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i])
  }
  return window.btoa(binary)
}

function decodeUtf8Base64(b64: string): string {
  const binary = window.atob(b64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return new TextDecoder().decode(bytes)
}

export function buildTransferCode(): string {
  const data: TransferPayload['data'] = {}
  try {
    const rawMoney = window.localStorage.getItem(MONEY_STORAGE_KEY)
    if (rawMoney !== null) {
      const m = Number(rawMoney)
      if (Number.isFinite(m) && m >= 0) data.money = Math.floor(m)
    }

    const rawInv = window.localStorage.getItem(INVENTORY_STORAGE_KEY)
    if (rawInv) {
      const parsed = JSON.parse(rawInv)
      if (Array.isArray(parsed)) data.inventory = parsed
    }

    const rawAvatar = window.localStorage.getItem(AVATAR_STORAGE_KEY)
    if (rawAvatar) {
      const parsed = JSON.parse(rawAvatar)
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        data.avatarConfig = parsed as Record<string, unknown>
      }
    }

    const rawBio = window.localStorage.getItem(BIO_STORAGE_KEY)
    if (rawBio !== null) {
      data.bio = sanitizeBio(rawBio)
    }

    const rawOnline = window.localStorage.getItem(ONLINE_SECONDS_STORAGE_KEY)
    if (rawOnline !== null) {
      const s = Number(rawOnline)
      if (Number.isFinite(s) && s >= 0) data.onlineSeconds = Math.floor(s)
    }

    const rawName = window.localStorage.getItem(PLAYER_NAME_KEY)
    if (rawName && rawName.trim()) {
      data.playerName = rawName.trim().slice(0, 24)
    }
  } catch {
    // Ignore storage read errors
  }

  // Strictly NEVER include kukps_owner_verified_hash in export codes
  const payload: TransferPayload = { v: 1, data }
  return `${TRANSFER_PREFIX}${encodeUtf8Base64(JSON.stringify(payload))}`
}

function validateAndApplyTransferCode(rawCode: string): { ok: boolean; message: string } {
  const cleaned = rawCode.trim()
  if (!cleaned.startsWith(TRANSFER_PREFIX)) {
    return { ok: false, message: 'รูปแบบโค้ดไม่ถูกต้อง (ต้องขึ้นต้นด้วย KUKPS1:)' }
  }

  let parsed: unknown
  try {
    const b64 = cleaned.slice(TRANSFER_PREFIX.length).trim()
    if (!b64) return { ok: false, message: 'โค้ดย้ายตัวว่างเปล่า' }
    const jsonText = decodeUtf8Base64(b64)
    parsed = JSON.parse(jsonText)
  } catch {
    return { ok: false, message: 'ถอดรหัสโค้ดไม่สำเร็จ กรุณาตรวจสอบโค้ดอีกครั้ง' }
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, message: 'ข้อมูลในโค้ดไม่สมบูรณ์' }
  }

  const obj = parsed as { v?: unknown; data?: unknown }
  if (obj.v !== 1 || !obj.data || typeof obj.data !== 'object' || Array.isArray(obj.data)) {
    return { ok: false, message: 'เวอร์ชันโค้ดไม่รองรับ' }
  }

  const d = obj.data as Record<string, unknown>

  // Validate every present field before writing anything to localStorage
  let validMoney: number | undefined
  if (d.money !== undefined) {
    if (typeof d.money !== 'number' || !Number.isFinite(d.money) || d.money < 0) {
      return { ok: false, message: 'ค่าเงินในโค้ดไม่ถูกต้อง' }
    }
    validMoney = Math.floor(d.money)
  }

  let validInventory: unknown[] | undefined
  if (d.inventory !== undefined) {
    if (!Array.isArray(d.inventory)) {
      return { ok: false, message: 'ข้อมูลกระเป๋าในโค้ดไม่ถูกต้อง' }
    }
    const okItems = d.inventory.every(
      (item) =>
        Boolean(item) &&
        typeof item === 'object' &&
        !Array.isArray(item) &&
        typeof (item as { id?: unknown }).id === 'string' &&
        typeof (item as { quantity?: unknown }).quantity === 'number' &&
        Number.isFinite((item as { quantity: number }).quantity) &&
        (item as { quantity: number }).quantity > 0,
    )
    if (!okItems) {
      return { ok: false, message: 'รายการของในกระเป๋าไม่ถูกต้อง' }
    }
    validInventory = d.inventory.slice(0, INVENTORY_MAX_SLOTS)
  }

  let validAvatar: Record<string, unknown> | undefined
  if (d.avatarConfig !== undefined) {
    if (
      !d.avatarConfig ||
      typeof d.avatarConfig !== 'object' ||
      Array.isArray(d.avatarConfig)
    ) {
      return { ok: false, message: 'ข้อมูลชุดแต่งตัวไม่ถูกต้อง' }
    }
    validAvatar = d.avatarConfig as Record<string, unknown>
  }

  let validBio: string | undefined
  if (d.bio !== undefined) {
    if (typeof d.bio !== 'string') {
      return { ok: false, message: 'ข้อมูลแนะนำตัว (Bio) ไม่ถูกต้อง' }
    }
    validBio = sanitizeBio(d.bio)
  }

  let validOnlineSeconds: number | undefined
  if (d.onlineSeconds !== undefined) {
    if (
      typeof d.onlineSeconds !== 'number' ||
      !Number.isFinite(d.onlineSeconds) ||
      d.onlineSeconds < 0
    ) {
      return { ok: false, message: 'ข้อมูลเวลาออนไลน์ไม่ถูกต้อง' }
    }
    validOnlineSeconds = Math.floor(d.onlineSeconds)
  }

  let validPlayerName: string | undefined
  if (d.playerName !== undefined) {
    if (typeof d.playerName !== 'string') {
      return { ok: false, message: 'ชื่อผู้เล่นไม่ถูกต้อง' }
    }
    const trimmed = d.playerName.trim().slice(0, 24)
    if (trimmed) validPlayerName = trimmed
  }

  try {
    if (validMoney !== undefined) {
      window.localStorage.setItem(MONEY_STORAGE_KEY, String(validMoney))
    }
    if (validInventory !== undefined) {
      window.localStorage.setItem(INVENTORY_STORAGE_KEY, JSON.stringify(validInventory))
    }
    if (validAvatar !== undefined) {
      window.localStorage.setItem(AVATAR_STORAGE_KEY, JSON.stringify(validAvatar))
    }
    if (validBio !== undefined) {
      window.localStorage.setItem(BIO_STORAGE_KEY, validBio)
    }
    if (validOnlineSeconds !== undefined) {
      window.localStorage.setItem(ONLINE_SECONDS_STORAGE_KEY, String(validOnlineSeconds))
    }
    if (validPlayerName !== undefined) {
      window.localStorage.setItem(PLAYER_NAME_KEY, validPlayerName)
    }
  } catch {
    return { ok: false, message: 'บันทึกข้อมูลลงเครื่องไม่สำเร็จ' }
  }

  return { ok: true, message: 'กู้คืนสำเร็จ กำลังรีโหลด...' }
}

const TIME_OPTIONS: Array<{ id: TimeOfDay; label: string; icon: typeof Sun }> = [
  { id: 'day', label: 'กลางวัน', icon: Sun },
  { id: 'sunset', label: 'ยามเย็น', icon: Sunset },
  { id: 'night', label: 'กลางคืน', icon: Moon },
]

interface WebAudioChain {
  ctx: AudioContext
  source: MediaElementAudioSourceNode
  gain: GainNode
}

// Guard so createMediaElementSource is called at most once per HTMLAudioElement
const audioChainMap = new WeakMap<HTMLAudioElement, WebAudioChain>()

function calcPerceptualGain(volume: number, muted: boolean): number {
  if (muted || volume <= 0) return 0
  return Math.pow(Math.min(1, Math.max(0, volume)), 1.5) * 0.5
}

/**
 * Headless Lo-fi audio controller using Web Audio API GainNode streaming
 * so iOS/iPadOS Safari respects volume sliders (HTMLMediaElement.volume is read-only on iOS).
 */
export function BgmAudioController() {
  const settings = useAppSettings()
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const startedRef = useRef(false)
  const mutedRef = useRef(settings.musicMuted)
  const volRef = useRef(settings.musicVolume)

  mutedRef.current = settings.musicMuted
  volRef.current = settings.musicVolume

  const ensureWebAudio = (audio: HTMLAudioElement): WebAudioChain | null => {
    const existing = audioChainMap.get(audio)
    if (existing) return existing
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!AudioCtx) return null
      const ctx = new AudioCtx()
      const source = ctx.createMediaElementSource(audio)
      const gain = ctx.createGain()
      gain.gain.value = calcPerceptualGain(volRef.current, mutedRef.current)
      source.connect(gain)
      gain.connect(ctx.destination)
      const chain: WebAudioChain = { ctx, source, gain }
      audioChainMap.set(audio, chain)
      return chain
    } catch {
      return null
    }
  }

  const applyVolume = (audio: HTMLAudioElement, volume: number, muted: boolean, immediate = false) => {
    const targetGain = calcPerceptualGain(volume, muted)
    const chain = audioChainMap.get(audio)
    if (chain) {
      audio.volume = 1
      audio.muted = muted || volume <= 0
      if (immediate) {
        chain.gain.gain.value = targetGain
      } else {
        chain.gain.gain.setTargetAtTime(targetGain, chain.ctx.currentTime, 0.03)
      }
    } else {
      // Fallback when Web Audio API is unavailable
      audio.volume = targetGain
      audio.muted = muted || volume <= 0
    }
  }

  useEffect(() => {
    const audio = new Audio('/lofi.mp3')
    audio.loop = true
    audio.preload = 'none'
    audio.crossOrigin = 'anonymous'
    audio.volume = 1
    audio.muted = mutedRef.current || volRef.current <= 0
    audioRef.current = audio

    const resumeAndPlay = () => {
      const chain = ensureWebAudio(audio)
      if (chain) {
        applyVolume(audio, volRef.current, mutedRef.current, true)
        const state = chain.ctx.state as string
        if (state === 'suspended' || state === 'interrupted') {
          chain.ctx.resume().catch(() => {})
        }
      } else {
        applyVolume(audio, volRef.current, mutedRef.current, true)
      }

      if (mutedRef.current || volRef.current <= 0) return
      if (!startedRef.current || audio.paused) {
        audio
          .play()
          .then(() => {
            startedRef.current = true
          })
          .catch(() => {})
      }
    }

    const onVisibility = () => {
      if (document.hidden) return
      const chain = audioChainMap.get(audio)
      if (chain) {
        const state = chain.ctx.state as string
        if (state === 'suspended' || state === 'interrupted') {
          chain.ctx.resume().catch(() => {})
        }
      }
    }

    window.addEventListener('pointerdown', resumeAndPlay, { passive: true })
    window.addEventListener('touchstart', resumeAndPlay, { passive: true })
    window.addEventListener('click', resumeAndPlay, { passive: true })
    window.addEventListener('keydown', resumeAndPlay)
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      window.removeEventListener('pointerdown', resumeAndPlay)
      window.removeEventListener('touchstart', resumeAndPlay)
      window.removeEventListener('click', resumeAndPlay)
      window.removeEventListener('keydown', resumeAndPlay)
      document.removeEventListener('visibilitychange', onVisibility)
      audio.pause()
      audio.src = ''
      audioRef.current = null
    }
  }, [])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    const chain = audioChainMap.get(audio)
    if (chain) {
      const state = chain.ctx.state as string
      if ((state === 'suspended' || state === 'interrupted') && !settings.musicMuted && settings.musicVolume > 0) {
        chain.ctx.resume().catch(() => {})
      }
    }
    applyVolume(audio, settings.musicVolume, settings.musicMuted, false)
    if (settings.musicMuted || settings.musicVolume <= 0) {
      audio.pause()
    } else if (startedRef.current || audio.paused) {
      audio
        .play()
        .then(() => {
          startedRef.current = true
        })
        .catch(() => {})
    }
  }, [settings.musicMuted, settings.musicVolume])

  return null
}

export function PhotoModeButton() {
  const { isPhotoMode } = useAppSettings()

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape' && isPhotoMode) {
        setPhotoMode(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isPhotoMode])

  return (
    <button
      type="button"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation()
        setPhotoMode(!isPhotoMode)
      }}
      title={isPhotoMode ? 'ออกจากโหมดถ่ายรูป (Esc)' : 'โหมดถ่ายรูป (ซ่อน UI)'}
      aria-label={isPhotoMode ? 'ออกจากโหมดถ่ายรูป' : 'โหมดถ่ายรูป'}
      className={`hud-icon-btn${isPhotoMode ? ' active' : ''}`}
    >
      <Camera size={15} />
    </button>
  )
}

export function SettingsButtonAndPopover() {
  const s = useAppSettings()
  const { isStandalone, triggerInstall } = usePwaInstall()
  const [bioDraft, setBioDraft] = useState<string>(() => loadLocalBio())
  const [exportCode, setExportCode] = useState<string>('')
  const [exportNotice, setExportNotice] = useState<string | null>(null)
  const [importInput, setImportInput] = useState<string>('')
  const [importStatus, setImportStatus] = useState<{ ok: boolean; text: string } | null>(null)

  const musicPct = s.musicMuted ? 0 : Math.round(s.musicVolume * 100)
  const voicePct = s.voiceMuted ? 0 : Math.round(s.voiceVolume * 100)

  const handleExport = () => {
    const code = buildTransferCode()
    setExportCode(code)
    void copyTextWithFallback(code).then((ok) => {
      setExportNotice(ok ? 'คัดลอกโค้ดแล้ว' : 'สร้างโค้ดแล้ว (แตะค้างเพื่อคัดลอก)')
      window.setTimeout(() => setExportNotice(null), 2600)
    })
  }

  const handleImport = () => {
    const res = validateAndApplyTransferCode(importInput)
    setImportStatus({ ok: res.ok, text: res.message })
    if (res.ok) {
      window.setTimeout(() => {
        window.location.reload()
      }, 650)
    }
  }

  return (
    <div style={{ position: 'relative' }} onPointerDown={(e) => e.stopPropagation()}>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          setSettingsOpen(!s.settingsOpen)
        }}
        title="ตั้งค่า"
        aria-label="ตั้งค่า"
        className={`hud-icon-btn${s.settingsOpen ? ' active' : ''}`}
      >
        <Settings size={15} />
      </button>

      {s.settingsOpen && (
        <div
          onClick={(e) => e.stopPropagation()}
          style={{
            position: 'absolute',
            top: 44,
            right: 0,
            zIndex: 280,
            width: 'min(276px, calc(100vw - 24px))',
            maxHeight: '78dvh',
            overflowY: 'auto',
            padding: 14,
            borderRadius: 16,
            background: 'rgba(255, 252, 248, 0.96)',
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)',
            border: '1px solid rgba(16, 185, 129, 0.35)',
            boxShadow: '0 14px 36px rgba(0, 0, 0, 0.18)',
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
            color: '#1f2937',
            touchAction: 'pan-y',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 13.5, fontWeight: 800, color: '#065f46' }}>ตั้งค่า</span>
            <button
              type="button"
              onClick={() => setSettingsOpen(false)}
              aria-label="ปิดตั้งค่า"
              style={{
                width: 24,
                height: 24,
                borderRadius: '50%',
                border: 'none',
                background: 'rgba(0,0,0,0.07)',
                color: '#374151',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <X size={13} />
            </button>
          </div>

          {/* Time of Day */}
          <div>
            <div style={{ fontSize: 11.5, fontWeight: 700, color: '#374151', marginBottom: 6 }}>
              ช่วงเวลา
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 1fr)',
                gap: 4,
                padding: 3,
                borderRadius: 11,
                background: 'rgba(16, 185, 129, 0.09)',
              }}
            >
              {TIME_OPTIONS.map((opt) => {
                const active = s.timeOfDay === opt.id
                const Icon = opt.icon
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTimeOfDay(opt.id)}
                    style={{
                      padding: '6px 4px',
                      borderRadius: 8,
                      border: 'none',
                      background: active ? '#059669' : 'transparent',
                      color: active ? '#ffffff' : '#374151',
                      fontSize: 11,
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 4,
                    }}
                  >
                    <Icon size={12} />
                    <span>{opt.label}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Music Volume */}
          <div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 5,
              }}
            >
              <span style={{ fontSize: 11.5, fontWeight: 700, color: '#374151' }}>
                เสียงเพลงคลอ
              </span>
              <span style={{ fontSize: 11, fontWeight: 700, color: '#059669' }}>{musicPct}%</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <button
                type="button"
                onClick={toggleMusicMuted}
                aria-label={s.musicMuted ? 'เปิดเสียงเพลง' : 'ปิดเสียงเพลง'}
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 9,
                  border: '1px solid rgba(16, 185, 129, 0.35)',
                  background: s.musicMuted ? '#f3f4f6' : '#ecfdf5',
                  color: s.musicMuted ? '#6b7280' : '#047857',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  flexShrink: 0,
                }}
              >
                {s.musicMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}
              </button>
              <input
                type="range"
                min={0}
                max={100}
                value={musicPct}
                onChange={(e) => setMusicVolume(Number(e.target.value) / 100)}
                aria-label="เสียงเพลงคลอ"
                style={{ flex: 1, accentColor: '#059669', cursor: 'pointer', touchAction: 'pan-x' }}
              />
            </div>
          </div>

          {/* Players / Voice Volume */}
          <div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 5,
              }}
            >
              <span style={{ fontSize: 11.5, fontWeight: 700, color: '#374151' }}>
                เสียงผู้เล่น (Voice)
              </span>
              <span style={{ fontSize: 11, fontWeight: 700, color: '#0284c7' }}>{voicePct}%</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <button
                type="button"
                onClick={toggleVoiceMuted}
                aria-label={s.voiceMuted ? 'เปิดเสียงผู้เล่น' : 'ปิดเสียงผู้เล่น'}
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 9,
                  border: '1px solid rgba(2, 132, 199, 0.35)',
                  background: s.voiceMuted ? '#f3f4f6' : '#e0f2fe',
                  color: s.voiceMuted ? '#6b7280' : '#0369a1',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  flexShrink: 0,
                }}
              >
                {s.voiceMuted ? <VolumeX size={15} /> : <Users size={15} />}
              </button>
              <input
                type="range"
                min={0}
                max={100}
                value={voicePct}
                onChange={(e) => setVoiceVolume(Number(e.target.value) / 100)}
                aria-label="เสียงผู้เล่น"
                style={{ flex: 1, accentColor: '#0284c7', cursor: 'pointer', touchAction: 'pan-x' }}
              />
            </div>
          </div>

          {/* Bio Editor */}
          <div style={{ borderTop: '1px solid rgba(15, 23, 42, 0.08)', paddingTop: 10 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 5,
              }}
            >
              <span style={{ fontSize: 11.5, fontWeight: 700, color: '#374151' }}>
                แนะนำตัว (Bio)
              </span>
              <span style={{ fontSize: 10.5, color: '#6b7280' }}>
                {bioDraft.length}/{MAX_BIO_LENGTH}
              </span>
            </div>
            <input
              type="text"
              value={bioDraft}
              maxLength={MAX_BIO_LENGTH}
              placeholder="เขียนแนะนำตัวสั้นๆ..."
              aria-label="แนะนำตัว (Bio)"
              className="text-base"
              onKeyDown={(e) => e.stopPropagation()}
              onKeyUp={(e) => e.stopPropagation()}
              onChange={(e) => {
                const v = e.target.value.slice(0, MAX_BIO_LENGTH)
                setBioDraft(v)
                setLocalBio(v)
              }}
              style={{
                width: '100%',
                padding: '6px 10px',
                borderRadius: 10,
                border: '1px solid rgba(16, 185, 129, 0.35)',
                background: '#ffffff',
                color: '#1f2937',
                fontSize: 16,
                outline: 'none',
                boxSizing: 'border-box',
              }}
            />
          </div>

          {/* Character Transfer / Backup (Export & Import) */}
          <div style={{ borderTop: '1px solid rgba(15, 23, 42, 0.08)', paddingTop: 10 }}>
            <div style={{ fontSize: 11.5, fontWeight: 700, color: '#374151', marginBottom: 6 }}>
              ย้ายตัวละคร / สำรองข้อมูล
            </div>

            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation()
                handleExport()
              }}
              style={{
                width: '100%',
                height: 32,
                borderRadius: 10,
                border: '1px solid rgba(16, 185, 129, 0.45)',
                background: '#ecfdf5',
                color: '#047857',
                fontSize: 11.5,
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 5,
                cursor: 'pointer',
              }}
            >
              {exportNotice ? <Copy size={13} /> : <Download size={13} />}
              <span>{exportNotice || 'คัดลอกโค้ดย้ายตัว'}</span>
            </button>

            {exportCode && (
              <textarea
                readOnly
                value={exportCode}
                aria-label="โค้ดย้ายตัวละคร"
                className="text-base"
                onClick={(e) => {
                  e.stopPropagation()
                  ;(e.target as HTMLTextAreaElement).select()
                }}
                onPointerDown={(e) => e.stopPropagation()}
                rows={2}
                style={{
                  marginTop: 6,
                  width: '100%',
                  padding: '6px 8px',
                  borderRadius: 9,
                  border: '1px solid #cbd5e1',
                  background: '#f8fafc',
                  color: '#334155',
                  fontSize: 16,
                  resize: 'none',
                  outline: 'none',
                  boxSizing: 'border-box',
                  wordBreak: 'break-all',
                }}
              />
            )}

            <div style={{ fontSize: 11, fontWeight: 600, color: '#64748b', marginTop: 8, marginBottom: 4 }}>
              นำเข้าโค้ดย้ายตัว
            </div>
            <textarea
              value={importInput}
              onChange={(e) => {
                setImportInput(e.target.value)
                if (importStatus) setImportStatus(null)
              }}
              placeholder="วางโค้ด KUKPS1:... ที่นี่"
              aria-label="นำเข้าโค้ดย้ายตัว"
              className="text-base"
              onKeyDown={(e) => e.stopPropagation()}
              onKeyUp={(e) => e.stopPropagation()}
              onPointerDown={(e) => e.stopPropagation()}
              rows={2}
              style={{
                width: '100%',
                padding: '6px 8px',
                borderRadius: 9,
                border: '1px solid rgba(2, 132, 199, 0.35)',
                background: '#ffffff',
                color: '#1f2937',
                fontSize: 16,
                resize: 'none',
                outline: 'none',
                boxSizing: 'border-box',
                wordBreak: 'break-all',
              }}
            />

            {importStatus && (
              <div
                style={{
                  marginTop: 4,
                  fontSize: 11,
                  fontWeight: 700,
                  color: importStatus.ok ? '#047857' : '#dc2626',
                }}
              >
                {importStatus.text}
              </div>
            )}

            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation()
                handleImport()
              }}
              style={{
                marginTop: 6,
                width: '100%',
                height: 32,
                borderRadius: 10,
                border: 'none',
                background: '#0284c7',
                color: '#ffffff',
                fontSize: 11.5,
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 5,
                cursor: 'pointer',
              }}
            >
              <Upload size={13} />
              <span>กู้คืนข้อมูล</span>
            </button>
          </div>

          {/* Install App / Add to Home Screen (hidden in standalone PWA) */}
          {!isStandalone && (
            <div style={{ borderTop: '1px solid rgba(15, 23, 42, 0.08)', paddingTop: 10 }}>
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation()
                  setSettingsOpen(false)
                  void triggerInstall()
                }}
                style={{
                  width: '100%',
                  height: 34,
                  borderRadius: 10,
                  border: '1px solid rgba(16, 185, 129, 0.45)',
                  background: '#059669',
                  color: '#ffffff',
                  fontSize: 12,
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  cursor: 'pointer',
                }}
              >
                <Download size={14} />
                <span>ติดตั้งแอป / เพิ่มไปจอโฮม</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
