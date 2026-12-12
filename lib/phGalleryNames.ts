export const PH_NAMES: Record<string, string[]> = {
  pearl: ['Emma and Jake', 'Nina and Cole', 'Maya and Theo', 'Sofia and Luca', 'Ava and Miles', 'Leah and Owen', 'Isla and Noah', 'Lily and Ben', 'Ella and James'],
  topaz: ['Weddings', 'Seniors', 'Maternity', 'Families', 'Newborn', 'Headshots'],
  quartz: ['Weddings', 'Graduates', 'Families', 'Maternity', 'Engagements', 'Headshots', 'Weddings', 'Graduates', 'Families', 'Maternity', 'Engagements', 'Headshots'],
}
export const PH_BASE = ['Wedding day', 'Engagement', 'Family']
export function phCountFor(layout?: string): number {
  return PH_NAMES[layout ?? '']?.length ?? 3
}
export function phNameFor(layout: string | undefined, i: number): string {
  const l = PH_NAMES[layout ?? '']
  return l ? (l[i] ?? PH_BASE[i % 3]) : PH_BASE[i % 3]
}
