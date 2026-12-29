import { useCallback, useEffect, useRef, useState } from 'react'
import { Mic, MicOff } from 'lucide-react'

const SPEAKING_THRESHOLD = 0.04

export default function MicButton() {
  const [isOn, setIsOn] = useState(false)
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const streamRef = useRef<MediaStream | null>(null)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const rafRef = useRef<number | null>(null)

  const stopMic = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {})
      audioCtxRef.current = null
    }
    setIsOn(false)
    setIsSpeaking(false)
  }, [])

  const startMic = useCallback(async () => {
    setError(null)
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('เบราว์เซอร์ไม่รองรับไมโครโฟน')
      return
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream

      const audioCtx = new AudioContext()
      audioCtxRef.current = audioCtx

      const source = audioCtx.createMediaStreamSource(stream)
      const analyser = audioCtx.createAnalyser()
      analyser.fftSize = 256
      source.connect(analyser)

      const data = new Uint8Array(analyser.frequencyBinCount)

      const checkLevel = () => {
        analyser.getByteTimeDomainData(data)
        let sum = 0
        for (let i = 0; i < data.length; i++) {
          const normalized = (data[i] - 128) / 128
          sum += normalized * normalized
        }
        const rms = Math.sqrt(sum / data.length)
        setIsSpeaking(rms > SPEAKING_THRESHOLD)
        rafRef.current = requestAnimationFrame(checkLevel)
      }

      setIsOn(true)
      checkLevel()
    } catch {
      stopMic()
      setError('ไม่สามารถเข้าถึงไมโครโฟนได้')
    }
  }, [stopMic])

  const handleToggle = () => {
    if (isOn) {
      stopMic()
    } else {
      void startMic()
    }
  }

  useEffect(() => stopMic, [stopMic])

  const borderColor = isOn
    ? isSpeaking
      ? '#22c55e'
      : 'rgba(76, 140, 100, 0.55)'
    : 'rgba(255, 255, 255, 0.85)'

  const boxShadow = isOn && isSpeaking
    ? '0 0 0 4px rgba(34, 197, 94, 0.35), 0 0 18px rgba(34, 197, 94, 0.55)'
    : '0 6px 20px rgba(74, 110, 128, 0.16)'

  return (
    <div
      style={{
        position: 'fixed',
        bottom: 16,
        right: 16,
        zIndex: 20,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-end',
        gap: 6,
      }}
    >
      {error && (
        <span
          style={{
            padding: '4px 10px',
            borderRadius: 8,
            background: 'rgba(254, 242, 242, 0.92)',
            border: '1px solid #fecaca',
            color: '#b91c1c',
            fontSize: 11,
            boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
          }}
        >
          {error}
        </span>
      )}
      <button
        type="button"
        onClick={handleToggle}
        aria-label={isOn ? 'ปิดไมโครโฟน' : 'เปิดไมโครโฟน'}
        title={isOn ? (isSpeaking ? 'กำลังพูด...' : 'ไมค์เปิดอยู่ (คลิกเพื่อปิด)') : 'คลิกเพื่อเปิดไมโครโฟน'}
        style={{
          width: 48,
          height: 48,
          borderRadius: '50%',
          border: `2px solid ${borderColor}`,
          background: isOn ? 'rgba(240, 253, 244, 0.88)' : 'rgba(255, 251, 245, 0.82)',
          backdropFilter: 'blur(8px)',
          WebkitBackdropFilter: 'blur(8px)',
          color: isOn ? '#15803d' : '#526056',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
          boxShadow,
          transition: 'border-color 120ms ease, box-shadow 120ms ease, background 150ms ease, color 150ms ease',
        }}
      >
        {isOn ? <Mic size={20} /> : <MicOff size={20} />}
      </button>
    </div>
  )
}
