'use client'
import type { SectionPickerMeta } from './SectionCatalog'

export default function LayoutPicker({
  meta,
  activeKey,
  onPick,
  onBack,
}: {
  meta: SectionPickerMeta
  activeKey: string | null | undefined
  onPick: (layoutKey: string) => void
  onBack: () => void
}) {
  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex w-fit items-center gap-1.5 whitespace-nowrap rounded-lg px-2 py-1 text-xs font-medium text-ink-soft transition hover:bg-black/5 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-twilight"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m15 18-6-6 6-6" />
        </svg>
        Back to section
      </button>

      <div>
        <h3 className="font-fraunces text-lg font-semibold leading-tight text-ink">{meta.title}</h3>
        <p className="mt-1 text-xs text-ink-soft">Tap a preview to try it on this section right away.</p>
      </div>

      <div className={'grid gap-2.5 ' + (meta.cols === 2 ? 'grid-cols-2' : 'grid-cols-1')}>
        {meta.items.map((it) => {
          const active = activeKey === it.key
          return (
            <button
              key={it.key}
              type="button"
              onClick={() => onPick(it.key)}
              className={
                'group relative overflow-hidden rounded-xl border bg-[#FFFCF8] p-1.5 text-left transition duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-twilight ' +
                (active
                  ? 'border-twilight ring-2 ring-twilight/40 shadow-[0_8px_20px_-10px_rgba(42,31,36,0.28)]'
                  : 'border-[#EADFD6] hover:border-twilight/60 hover:shadow-[0_8px_20px_-12px_rgba(42,31,36,0.2)]')
              }
            >
              <div
                className="relative w-full overflow-hidden rounded-lg bg-[#F3EBE1]"
                style={{ aspectRatio: meta.ar }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={it.img}
                  alt={it.name + ' layout preview'}
                  loading="lazy"
                  className="h-full w-full object-cover object-top transition duration-200 group-hover:scale-[1.02]"
                />
                {active && (
                  <span className="absolute right-1.5 top-1.5 inline-flex items-center gap-1 rounded-full bg-twilight px-2 py-0.5 text-[10px] font-semibold text-white shadow-sm">
                    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M20 6 9 17l-5-5" />
                    </svg>
                    Active
                  </span>
                )}
              </div>
              <p className="mt-1.5 truncate px-1 pb-0.5 text-xs font-medium text-ink">{it.name}</p>
            </button>
          )
        })}
      </div>
    </div>
  )
}
