import { describe, it, expect, vi, afterEach } from 'vitest'
import { getYear } from '../src/github'
describe('GitHub client', () => {
  afterEach(() => vi.unstubAllGlobals())
  it('maps only returned calendar and repository fields, preserves event limitations', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: {
              viewer: {
                login: 'octo',
                name: null,
                avatarUrl: '',
                createdAt: '2020-01-01',
                url: 'https://github.com/octo',
                repositories: { nodes: [], pageInfo: { hasNextPage: false, endCursor: null } },
                contributionsCollection: {
                  contributionYears: [2024],
                  restrictedContributionsCount: 1,
                  totalCommitContributions: 2,
                  totalIssueContributions: 1,
                  totalPullRequestContributions: 0,
                  totalPullRequestReviewContributions: 0,
                  contributionCalendar: {
                    totalContributions: 3,
                    weeks: [{ contributionDays: [{ date: '2024-01-01', contributionCount: 3 }] }],
                  },
                },
              },
            },
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(new Response('[]', { status: 200 }))
    vi.stubGlobal('fetch', fetch)
    const data = await getYear('secret-test-token', 2024)
    expect(data.total).toBe(3)
    expect(data.days.length).toBe(366)
    expect(data.activity).toEqual([])
    expect(data.profile.login).toBe('octo')
    expect(fetch.mock.calls.every((c) => String(c[0]).startsWith('https://api.github.com/'))).toBe(
      true,
    )
  })
  it('handles expired credentials', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 401 })))
    await expect(getYear('invalid', 2024)).rejects.toThrow('rejected the token')
  })
  it('handles rate limits', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          new Response('{}', { status: 403, headers: { 'x-ratelimit-remaining': '0' } }),
        ),
    )
    await expect(getYear('invalid', 2024)).rejects.toThrow('rate limit')
  })
})
