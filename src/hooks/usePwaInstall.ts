import { useCallback, useEffect, useState } from 'react'
import { isInAppBrowser } from '../components/InAppBrowserBanner'

export type PwaPlatformMode =
  | 'standalone'
  | 'android-prompt'
  | 'in-app'
  | 'ios'
  | 'other'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

function checkStandalone(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false
  const nav = navigator as Navigator & { standalone?: boolean }
  return (
    nav.standalone === true ||
    Boolean(window.matchMedia?.('(display-mode: standalone)').matches)
  )
}

function checkIsIos(): boolean {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent || ''
  if (/iPhone|iPad|iPod/i.test(ua)) return true
  // iPadOS 13+ Safari reports MacIntel with touch points
  return navigator.platform === 'MacIntel' && (navigator.maxTouchPoints ?? 0) > 1
}

function checkIsIpad(): boolean {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent || ''
  if (/iPad/i.test(ua)) return true
  return navigator.platform === 'MacIntel' && (navigator.maxTouchPoints ?? 0) > 1
}

// Shared module-level state so SettingsModal button and PwaInstallModal stay in sync
let deferredPrompt: BeforeInstallPromptEvent | null = null
let installModalOpen = false
let installedFlag = false
const listeners = new Set<() => void>()

function notify() {
  listeners.forEach((fn) => fn())
}

let listenersBound = false
function ensureGlobalListeners() {
  if (listenersBound || typeof window === 'undefined') return
  listenersBound = true

  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault()
    deferredPrompt = e as BeforeInstallPromptEvent
    notify()
  })

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null
    installedFlag = true
    installModalOpen = false
    notify()
  })
}

export function setPwaInstallModalOpen(open: boolean) {
  if (installModalOpen === open) return
  installModalOpen = open
  notify()
}

export function usePwaInstall() {
  const [, setTick] = useState(0)

  useEffect(() => {
    ensureGlobalListeners()
    const onChange = () => setTick((t) => t + 1)
    listeners.add(onChange)
    return () => {
      listeners.delete(onChange)
    }
  }, [])

  const isStandalone = installedFlag || checkStandalone()
  const isInApp = !isStandalone && isInAppBrowser()
  const isIos = !isStandalone && !isInApp && checkIsIos()
  const isIpad = isIos && checkIsIpad()

  let platformMode: PwaPlatformMode = 'other'
  if (isStandalone) {
    platformMode = 'standalone'
  } else if (deferredPrompt) {
    platformMode = 'android-prompt'
  } else if (isInApp) {
    platformMode = 'in-app'
  } else if (isIos) {
    platformMode = 'ios'
  }

  const triggerInstall = useCallback(async () => {
    if (isStandalone) return
    if (deferredPrompt) {
      const promptEvent = deferredPrompt
      deferredPrompt = null
      notify()
      try {
        await promptEvent.prompt()
        const choice = await promptEvent.userChoice
        if (choice.outcome === 'accepted') {
          installedFlag = true
          installModalOpen = false
          notify()
        }
      } catch {
        // Ignore cancelled prompt errors
      }
      return
    }
    setPwaInstallModalOpen(true)
  }, [isStandalone])

  return {
    isStandalone,
    platformMode,
    isIpad,
    modalOpen: installModalOpen,
    setModalOpen: setPwaInstallModalOpen,
    triggerInstall,
  }
}
