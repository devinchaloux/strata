import { describe, it, expect } from 'vitest'
import { version } from '../../package.json'
import { versionLabel } from '@/lib/version'
import { feedbackUrl, reportIssueUrl } from '@/lib/issues'

describe('versionLabel', () => {
  it('is the package version and the short commit', () => {
    expect(versionLabel()).toMatch(/^\d+\.\d+\.\d+ \(([0-9a-f]{7}|dev)\)$/)
    expect(versionLabel().startsWith(`${version} (`)).toBe(true)
  })

  it('fills in the report form’s Strata version', () => {
    expect(new URL(reportIssueUrl()).searchParams.get('version')).toBe(versionLabel())
  })

  it('opens the site’s contact form on the Strata topic, with the version', () => {
    const url = new URL(feedbackUrl())
    expect(url.origin + url.pathname).toBe('https://devinchaloux.com/contact')
    expect(url.searchParams.get('topic')).toBe('Strata')
    expect(url.searchParams.get('context')).toContain(versionLabel())
  })

  it('puts an error message first, so the site keeps it', () => {
    const context = new URL(feedbackUrl('Error: boom')).searchParams.get('context') ?? ''
    expect(context.startsWith('Error: boom · Strata · ')).toBe(true)
  })
})
