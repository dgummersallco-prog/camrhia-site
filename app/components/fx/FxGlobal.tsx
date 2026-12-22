'use client'

import { useEffect } from 'react'

const SEL = 'a.bg-twilight, button.bg-twilight, [data-magnetic]'

export default function FxGlobal() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || window.matchMedia('(pointer: coarse)').matches) return
    let cur: HTMLElement | null = null
    const label = (el: HTMLElement) => el.querySelector<HTMLElement>('[data-fx-label]')
    const reset = (el: HTMLElement) => {
      el.style.transition = 'transform .3s cubic-bezier(.34,1.56,.64,1)'
      el.style.transform = ''
      const l = label(el)
      if (l) { l.style.transition = 'transform .3s cubic-bezier(.34,1.56,.64,1)'; l.style.transform = '' }
      setTimeout(() => { el.style.transition = ''; if (l) l.style.transition = '' }, 320)
    }
    const move = (e: PointerEvent) => {
      const t = (e.target as HTMLElement | null)?.closest?.(SEL) as HTMLElement | null
      if (cur && cur !== t) { reset(cur); cur = null }
      if (!t || (t as HTMLButtonElement).disabled) return
      cur = t
      const r = t.getBoundingClientRect()
      const dx = e.clientX - (r.left + r.width / 2)
      const dy = e.clientY - (r.top + r.height / 2)
      t.style.transition = 'transform .12s ease-out'
      t.style.transform = 'translate(' + dx * 0.16 + 'px,' + dy * 0.28 + 'px)'
      const l = label(t)
      if (l) { l.style.transition = 'transform .12s ease-out'; l.style.transform = 'translate(' + dx * 0.14 + 'px,' + dy * 0.22 + 'px)' }
    }
    const out = (e: PointerEvent) => {
      if (cur && !cur.contains(e.relatedTarget as Node | null)) { reset(cur); cur = null }
    }
    document.addEventListener('pointermove', move)
    document.addEventListener('pointerout', out)
    return () => { document.removeEventListener('pointermove', move); document.removeEventListener('pointerout', out) }
  }, [])
  return null
}
