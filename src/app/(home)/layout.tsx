import type { ReactNode } from 'react'
import { Anton, Caveat_Brush, Inter_Tight } from 'next/font/google'
import { MotionProvider, MotionToggle } from '@/components/providers/MotionProvider'
import '@/components/haldoren/haldoren.css'

const interTight = Inter_Tight({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter-tight',
})

const caveatBrush = Caveat_Brush({
  subsets: ['latin'],
  weight: '400',
  display: 'swap',
  variable: '--font-caveat-brush',
})

const anton = Anton({
  subsets: ['latin'],
  weight: '400',
  display: 'swap',
  variable: '--font-anton',
})

export default function HomeLayout({ children }: { children: ReactNode }) {
  return (
    <div className={`${interTight.variable} ${caveatBrush.variable} ${anton.variable}`}>
      <MotionProvider>
        {children}
        <MotionToggle className="left-1/2 top-3 -translate-x-1/2 min-[821px]:bottom-4 min-[821px]:left-4 min-[821px]:top-auto min-[821px]:translate-x-0" />
      </MotionProvider>
    </div>
  )
}
