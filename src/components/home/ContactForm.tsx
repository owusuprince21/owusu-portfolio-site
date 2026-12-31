'use client'

import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { RateLimitError, sendContactMessage } from '@/lib/api'

/** Limits match the server side schema in /api/contact. */
const schema = z.object({
  name: z.string().trim().min(2, 'Enter your name').max(100, 'Use 100 characters or fewer'),
  email: z.string().trim().email('Enter a valid email address').max(200, 'Use 200 characters or fewer'),
  message: z
    .string()
    .trim()
    .min(10, 'Write at least 10 characters')
    .max(5000, 'Use 5000 characters or fewer'),
})

type FormValues = z.infer<typeof schema>
type Result = { ok: boolean; text: string }

export function ContactForm() {
  const [result, setResult] = useState<Result | null>(null)
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', email: '', message: '' },
  })

  const onSubmit = async (values: FormValues) => {
    setResult(null)
    try {
      await sendContactMessage(values)
      reset()
      setResult({ ok: true, text: 'Message sent. I will reply by email.' })
    } catch (error) {
      setResult({
        ok: false,
        text:
          error instanceof RateLimitError
            ? 'Too many messages were sent recently. Try again later or email powusu050@gmail.com.'
            : 'Your message was not sent. Email powusu050@gmail.com or try again in a moment.',
      })
    }
  }

  const field = (name: keyof FormValues) => ({
    id: `contact-${name}`,
    'aria-invalid': Boolean(errors[name]),
    'aria-describedby': errors[name] ? `contact-${name}-error` : undefined,
    ...register(name),
  })

  const errorFor = (name: keyof FormValues) =>
    errors[name] ? (
      <p id={`contact-${name}-error`} className="pf-error">
        {errors[name]?.message}
      </p>
    ) : null

  return (
    <form id="contact-form" className="pf-form" onSubmit={handleSubmit(onSubmit)} noValidate>
      <div>
        <label htmlFor="contact-name">Name</label>
        <input type="text" autoComplete="name" {...field('name')} />
        {errorFor('name')}
      </div>
      <div>
        <label htmlFor="contact-email">Email</label>
        <input type="email" autoComplete="email" {...field('email')} />
        {errorFor('email')}
      </div>
      <div>
        <label htmlFor="contact-message">Message</label>
        <textarea rows={5} {...field('message')} />
        {errorFor('message')}
      </div>
      <button type="submit" disabled={isSubmitting}>
        {isSubmitting ? 'Sending' : 'Send message'}
      </button>
      <p role="status" className={result ? (result.ok ? 'pf-ok' : 'pf-error') : 'sr-only'}>
        {result?.text}
      </p>
    </form>
  )
}
