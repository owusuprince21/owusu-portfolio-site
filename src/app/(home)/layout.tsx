import type { ReactNode } from 'react'
import { Anton, Mr_Dafoe, Inter_Tight } from 'next/font/google'
import { MotionProvider } from '@/components/providers/MotionProvider'
import '@/components/haldoren/haldoren.css'
import '@/components/home/home.css'

const interTight = Inter_Tight({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter-tight',
})

const mrDafoe = Mr_Dafoe({
  subsets: ['latin'],
  weight: '400',
  display: 'swap',
  variable: '--font-signature',
})

const anton = Anton({
  subsets: ['latin'],
  weight: '400',
  display: 'swap',
  variable: '--font-anton',
})

export default function HomeLayout({ children }: { children: ReactNode }) {
  return (
    <div className={`${interTight.variable} ${mrDafoe.variable} ${anton.variable}`}>
      <MotionProvider>
        {children}
      </MotionProvider>
    </div>
  )
}
