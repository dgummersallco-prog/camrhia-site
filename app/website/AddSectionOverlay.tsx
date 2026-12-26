'use client'
import { useEffect, useState } from 'react'
import { ADD_CATEGORIES, ADD_SECTION_OPTIONS, type AddCategory, type AddSectionOption } from './SectionCatalog'

function CustomThumb({ preset }: { preset?: AddSectionOption['preset'] }) {
  if (preset === 'split') {
    return (
      <div className="flex h-full w-full items-center gap-2.5 bg-[#FBF6F0] p-3">
        <div className="h-full w-[44%] rounded-md bg-[#E6D7C9]" />
        <div className="flex flex-1 flex-col gap-1.5">
          <div className="h-2.5 w-3/4 rounded-full bg-[#2A1F24]/75" />
          <div className="h-1.5 w-full rounded-full bg-[#6F5E64]/45" />
          <div className="h-1.5 w-5/6 rounded-full bg-[#6F5E64]/35" />
          <div className="h-1.5 w-2/3 rounded-full bg-[#6F5E64]/35" />
        </div>
      </div>
    )
  }
  if (preset === 'text') {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[#FBF6F0] p-4">
        <div className="h-2.5 w-1/2 rounded-full bg-[#2A1F24]/75" />
        <div className="h-1.5 w-4/5 rounded-full bg-[#6F5E64]/40" />
        <div className="h-1.5 w-2/3 rounded-full bg-[#6F5E64]/35" />
      </div>
    )
  }
  if (preset === 'quote') {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[#F3EBE1] p-4">
        <span className="font-fraunces text-2xl leading-none text-twilight">“</span>
        <div className="h-2 w-3/4 rounded-full bg-[#2A1F24]/65" />
        <div className="h-1.5 w-1/3 rounded-full bg-[#6F5E64]/45" />
      </div>
    )
  }
  if (preset === 'cta') {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-2.5 bg-[#FBF6F0] p-4">
        <div className="h-2.5 w-3/5 rounded-full bg-[#2A1F24]/75" />
        <div className="h-5 w-20 rounded-full bg-twilight" />
      </div>
    )
  }
  return (
    <div className="flex h-full w-full items-center justify-center border border-dashed border-[#EADFD6] bg-[#FFFCF8] p-4">
      <span className="text-xs font-medium text-ink-soft">Empty canvas</span>
    </div>
  )
}

export default function AddSectionOverlay({
  onSelect,
  onClose,
  existingKeys,
  allowCustom,
}: {
  onSelect: (opt: AddSectionOption) => void
  onClose: () => void
  existingKeys: string[]
  allowCustom: boolean
}) {
  const [cat, setCat] = useState<AddCategory>('all')

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const cats = allowCustom ? ADD_CATEGORIES : ADD_CATEGORIES.filter((c) => c.id !== 'custom')
  const items = ADD_SECTION_OPTIONS.filter((o) => {
    if (!allowCustom && o.sectionKey === 'custom') return false
    return cat === 'all' ? true : o.category === cat
  })

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Add a section"
      onClick={onClose}
      className="absolute inset-0 z-40 flex items-center justify-center bg-[#2A1F24]/35 p-3 backdrop-blur-[2px] md:p-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex h-[min(86%,680px)] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#EADFD6] bg-[#FBF6F0] shadow-[0_24px_60px_-16px_rgba(42,31,36,0.35)] md:flex-row"
      >
        {/* Left category rail */}
        <nav aria-label="Section categories" className="flex shrink-0 flex-row gap-1 overflow-x-auto border-b border-[#EADFD6] bg-[#FFFCF8] p-2.5 md:w-52 md:flex-col md:overflow-y-auto md:overflow-x-hidden md:border-b-0 md:border-r md:p-3">
          <div className="mb-2 hidden px-2.5 pt-1 md:block">
            <h2 className="font-fraunces text-lg font-semibold text-ink">Add a section</h2>
            <p className="mt-0.5 text-xs text-ink-soft">Choose a look to drop into this spot.</p>
          </div>
          {cats.map((c) => {
            const active = cat === c.id
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setCat(c.id)}
                className={
                  'whitespace-nowrap rounded-lg px-3 py-2 text-left text-xs font-medium transition duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-twilight md:text-sm ' +
                  (active ? 'bg-twilight text-white' : 'text-ink-soft hover:bg-[#F3EBE1] hover:text-ink')
                }
              >
                {c.label}
              </button>
            )
          })}
        </nav>

        {/* Right thumbnail grid */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="flex items-center justify-between border-b border-[#EADFD6] bg-[#FFFCF8] px-4 py-3 md:px-5">
            <div>
              <h3 className="font-fraunces text-base font-semibold text-ink md:text-lg">
                {cats.find((c) => c.id === cat)?.label ?? 'All sections'}
              </h3>
              <p className="text-xs text-ink-soft">{items.length} options</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close section library"
              className="flex h-8 w-8 items-center justify-center rounded-full text-ink-soft transition hover:bg-[#F3EBE1] hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-twilight"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 md:p-5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((opt) => {
                const onPage = opt.sectionKey !== 'custom' && opt.sectionKey !== 'hero' && existingKeys.includes(opt.sectionKey)
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onSelect(opt)}
                    className="group flex flex-col overflow-hidden rounded-xl border border-[#EADFD6] bg-[#FFFCF8] p-1.5 text-left transition duration-150 hover:border-twilight/70 hover:shadow-[0_10px_24px_-12px_rgba(42,31,36,0.24)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-twilight"
                  >
                    <div className="relative w-full overflow-hidden rounded-lg bg-[#F3EBE1]" style={{ aspectRatio: opt.ar }}>
                      {opt.img ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={opt.img}
                          alt={opt.name + ' section preview'}
                          loading="lazy"
                          className="h-full w-full object-cover object-top transition duration-200 group-hover:scale-[1.03]"
                        />
                      ) : (
                        <CustomThumb preset={opt.preset} />
                      )}
                      {onPage && (
                        <span className="absolute right-1.5 top-1.5 rounded-full bg-[#2A1F24]/85 px-2 py-0.5 text-[10px] font-medium text-[#FFFCF8]">
                          On page · swaps look
                        </span>
                      )}
                    </div>
                    <div className="px-1 pb-0.5 pt-2">
                      <p className="truncate text-xs font-semibold text-ink">{opt.name}</p>
                      <p className="truncate text-[11px] text-ink-soft">{opt.desc}</p>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
