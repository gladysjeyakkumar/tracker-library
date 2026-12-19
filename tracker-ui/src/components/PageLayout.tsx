
import type { ReactNode } from 'react'

interface PageLayoutProps {
  children: ReactNode
}

function PageLayout({ children }: PageLayoutProps) {
  return (
    <main className="app-container">
      {children}
    </main>
  )
}

export default PageLayout
