export const metadata = { title: 'Your session', robots: { index: false, follow: false } }

export default function ClientLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
