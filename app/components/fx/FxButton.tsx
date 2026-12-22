'use client'

import type { ButtonHTMLAttributes } from 'react'

export function FxButton({ busy, children, className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { busy?: boolean }) {
  return (
    <button {...rest} disabled={rest.disabled || busy} data-busy={busy ? '1' : '0'} className={'fx-btn ' + className}>
      <span className="fx-btn-label" data-fx-label>{children}</span>
      <span className="fx-btn-bar" aria-hidden="true"><i /></span>
    </button>
  )
}
