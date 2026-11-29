/**
 * Where people tell us about Strata. Feedback goes to the contact form on
 * devinchaloux.com, which needs no account; bug reports and vocabulary
 * suggestions can also go to Strata's GitHub issue forms
 * (.github/ISSUE_TEMPLATE/). Both links carry the app version and browser,
 * so a message arrives with them filled in. docs/decisions.md, "Feedback
 * Without an Account".
 */
import { versionLabel } from '@/lib/version'

const ISSUES = 'https://github.com/devinchaloux/strata/issues/new'

function issueUrl(template: string, fields: Record<string, string | undefined>): string {
  const q = new URLSearchParams({ template })
  for (const [k, v] of Object.entries(fields)) if (v) q.set(k, v)
  return `${ISSUES}?${q}`
}

const CONTACT = 'https://devinchaloux.com/contact'

/**
 * The site's contact form with Strata picked as the topic and the version and
 * browser in a hidden field its email carries; `extra` (an error message)
 * goes in front of them.
 */
export function feedbackUrl(extra?: string): string {
  const browser = typeof navigator !== 'undefined' ? navigator.userAgent : ''
  // An error message goes first: the site keeps only the first 300 characters.
  const context = [extra, 'Strata', versionLabel(), browser].filter(Boolean).join(' · ')
  return `${CONTACT}?${new URLSearchParams({ topic: 'Strata', context })}`
}

/** A bug report or a request, with the version and browser filled in. */
export function reportIssueUrl(): string {
  return issueUrl('report.yml', {
    version: versionLabel(),
    browser: typeof navigator !== 'undefined' ? navigator.userAgent : undefined,
  })
}

/** A suggestion for the built-in vocabulary, prefilled with the library when there is one. */
export function suggestVocabularyUrl(library?: string): string {
  return issueUrl('vocabulary.yml', { library })
}
