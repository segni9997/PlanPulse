'use client'

import * as React from 'react'
import { cn } from '@/lib/utils'

export interface SwitchProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  checked: boolean
  onCheckedChange?: (checked: boolean) => void
  size?: 'sm' | 'default'
}

export function Switch({
  checked,
  onCheckedChange,
  disabled,
  size = 'default',
  className,
  ...props
}: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onCheckedChange?.(!checked)}
      className={cn(
        'hx-switch',
        checked && 'is-on',
        size === 'sm' && 'is-sm',
        disabled && 'opacity-50 cursor-not-allowed',
        className,
      )}
      {...props}
    >
      <span className="hx-switch-thumb" />
    </button>
  )
}
