import { randomBytes, scryptSync, timingSafeEqual } from 'crypto'

export function hashPw(pw: string): string {
  const salt = randomBytes(16).toString('hex')
  return `${salt}:${scryptSync(pw, salt, 32).toString('hex')}`
}

export function checkPw(pw: string, stored: string): boolean {
  const [salt, h] = stored.split(':')
  if (!salt || !h) return false
  const a = Buffer.from(h, 'hex')
  const b = scryptSync(pw, salt, 32)
  return a.length === b.length && timingSafeEqual(a, b)
}
