import Link from 'next/link'

export default function HomeTiles() {
  return (
    <div className="grid flex-1 grid-rows-2 gap-4">
      {([['Galleries', '/galleries'], ['Editing room', '/edit']] as [string, string][]).map(([label, href]) => (
        <Link key={href} href={href} className="group flex min-h-32 items-end justify-between rounded-3xl bg-twilight p-6 text-white shadow-sm transition hover:shadow-lg">
          <span className="font-fraunces text-3xl font-semibold" data-fx-label>{label}</span>
          <span className="text-2xl transition group-hover:translate-x-1">→</span>
        </Link>
      ))}
    </div>
  )
}
