import { calendar, CURRENT_YEAR } from './model'
import type { Profile, Repo, Activity, YearData } from './types'
interface GRepo {
  id: string
  name: string
  nameWithOwner: string
  url: string
  primaryLanguage: { name: string; color: string } | null
  stargazerCount: number
  forkCount: number
  issues: { totalCount: number }
  isPrivate: boolean
  updatedAt: string
  pushedAt: string | null
  isArchived: boolean
}
interface GData {
  viewer: Profile & {
    repositories: { nodes: GRepo[]; pageInfo: { hasNextPage: boolean; endCursor: string | null } }
    contributionsCollection: {
      contributionCalendar: {
        totalContributions: number
        weeks: { contributionDays: { date: string; contributionCount: number }[] }[]
      }
      contributionYears: number[]
      totalCommitContributions: number
      totalIssueContributions: number
      totalPullRequestContributions: number
      totalPullRequestReviewContributions: number
      restrictedContributionsCount: number
    }
  }
}
interface EventData {
  id: string
  type: string
  repo: { name: string }
  created_at: string
  public: boolean
  payload: {
    action?: string
    ref?: string
    ref_type?: string
    head?: string
    commits?: { message: string }[]
    pull_request?: { title: string; html_url: string }
    issue?: { title: string; html_url: string }
    comment?: { html_url: string }
  }
}
const repoFields =
  'id name nameWithOwner url primaryLanguage { name color } stargazerCount forkCount issues(states:OPEN) { totalCount } isPrivate updatedAt pushedAt isArchived'
const QUERY = `query City($from: DateTime!, $to: DateTime!) { viewer { login name avatarUrl createdAt url repositories(first:100,orderBy:{field:UPDATED_AT,direction:DESC},ownerAffiliations:[OWNER,COLLABORATOR,ORGANIZATION_MEMBER]) { nodes { ${repoFields} } pageInfo { hasNextPage endCursor } } contributionsCollection(from:$from,to:$to) { contributionYears restrictedContributionsCount totalCommitContributions totalIssueContributions totalPullRequestContributions totalPullRequestReviewContributions contributionCalendar { totalContributions weeks { contributionDays { date contributionCount } } } } } }`
async function request<T>(token: string, url: string, body?: object): Promise<T> {
  if (!url.startsWith('https://api.github.com/')) throw new Error('Invalid API endpoint')
  const res = await fetch(url, {
    method: body ? 'POST' : 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(25000),
  })
  if (res.status === 401)
    throw new Error('GitHub rejected the token. Reconnect with a valid token.')
  if (
    res.status === 429 ||
    (res.status === 403 && res.headers.get('x-ratelimit-remaining') === '0')
  ) {
    const reset = Number(res.headers.get('x-ratelimit-reset'))
    throw new Error(
      'GitHub API rate limit reached.' +
        (reset ? ' Try after ' + new Date(reset * 1000).toLocaleTimeString() + '.' : ''),
    )
  }
  if (!res.ok)
    throw new Error(`GitHub request failed (${res.status}). Check token access and try again.`)
  return res.json() as Promise<T>
}
async function graphql<T>(token: string, query: string, variables: object) {
  const data = await request<{ data?: T; errors?: { message: string }[] }>(
    token,
    'https://api.github.com/graphql',
    { query, variables },
  )
  if (data.errors?.length || !data.data)
    throw new Error(data.errors?.[0]?.message?.slice(0, 240) || 'GitHub did not return data.')
  return data.data
}
const mapRepo = (r: GRepo): Repo => ({
  id: r.id,
  name: r.name,
  nameWithOwner: r.nameWithOwner,
  url: r.url,
  language: r.primaryLanguage?.name || null,
  color: r.primaryLanguage?.color || null,
  stars: r.stargazerCount,
  forks: r.forkCount,
  issues: r.issues.totalCount,
  private: r.isPrivate,
  updatedAt: r.updatedAt,
  pushedAt: r.pushedAt,
  archived: r.isArchived,
})
export async function getYear(token: string, year: number): Promise<YearData> {
  if (!Number.isInteger(year) || year < 2008 || year > CURRENT_YEAR)
    throw new Error('Invalid year.')
  const to = year === CURRENT_YEAR ? new Date().toISOString() : `${year}-12-31T23:59:59Z`
  const { viewer: v } = await graphql<GData>(token, QUERY, { from: `${year}-01-01T00:00:00Z`, to })
  const collection = v.contributionsCollection,
    warnings: string[] = []
  let repos = v.repositories.nodes.map(mapRepo),
    page = v.repositories.pageInfo
  while (page.hasNextPage && repos.length < 500) {
    try {
      const { viewer } = await graphql<{
        viewer: { repositories: GData['viewer']['repositories'] }
      }>(
        token,
        `query More($cursor:String){viewer{repositories(first:100,after:$cursor,orderBy:{field:UPDATED_AT,direction:DESC},ownerAffiliations:[OWNER,COLLABORATOR,ORGANIZATION_MEMBER]){nodes{${repoFields}} pageInfo{hasNextPage endCursor}}}}`,
        { cursor: page.endCursor },
      )
      repos = repos.concat(viewer.repositories.nodes.map(mapRepo))
      page = viewer.repositories.pageInfo
    } catch {
      warnings.push('Repository list may be incomplete.')
      break
    }
  }
  if (page.hasNextPage)
    warnings.push('Repository list is limited to up to 500 visible repositories.')
  let activity: Activity[] = []
  try {
    const events = await request<EventData[]>(
      token,
      `https://api.github.com/users/${encodeURIComponent(v.login)}/events?per_page=100`,
    )
    activity = events.flatMap((e): Activity[] => {
      const p = e.payload
      let type = '',
        title = '',
        url = 'https://github.com/' + e.repo.name
      if (e.type === 'PushEvent') {
        type = 'Commit'
        title =
          p.commits?.at(-1)?.message?.split('\n')[0] ||
          'Pushed changes' + (p.ref ? ' to ' + p.ref.replace('refs/heads/', '') : '')
        url += p.head ? '/commit/' + p.head : '/commits'
      } else if (e.type === 'PullRequestEvent') {
        type = 'Pull request'
        title = (p.action || '') + ' ' + (p.pull_request?.title || 'pull request')
        url = p.pull_request?.html_url || url + '/pulls'
      } else if (e.type === 'IssuesEvent') {
        type = 'Issue'
        title = (p.action || '') + ' ' + (p.issue?.title || 'issue')
        url = p.issue?.html_url || url + '/issues'
      } else if (e.type === 'PullRequestReviewEvent') {
        type = 'Review'
        title = 'Reviewed a pull request'
        url = p.pull_request?.html_url || url + '/pulls'
      } else if (e.type === 'CreateEvent') {
        type = 'Create'
        title = 'Created ' + (p.ref_type || 'resource') + ' ' + (p.ref || '')
      } else return []
      return [
        {
          id: e.id,
          type,
          title: title.trim(),
          repo: e.repo.name,
          date: e.created_at,
          url,
          private: !e.public,
        },
      ]
    })
  } catch {
    warnings.push('Recent event feed is unavailable; calendar totals are still available.')
  }
  const days = calendar(
    year,
    collection.contributionCalendar.weeks.flatMap((w) =>
      w.contributionDays.map((d) => ({ date: d.date, count: d.contributionCount })),
    ),
  )
  return {
    year,
    days,
    total: days.reduce((s, d) => s + d.count, 0),
    profile: {
      login: v.login,
      name: v.name,
      avatarUrl: v.avatarUrl,
      createdAt: v.createdAt,
      url: v.url,
    },
    years: collection.contributionYears,
    repos,
    activity,
    fetchedAt: Date.now(),
    categories: {
      Commits: collection.totalCommitContributions,
      Issues: collection.totalIssueContributions,
      'Pull requests': collection.totalPullRequestContributions,
      Reviews: collection.totalPullRequestReviewContributions,
    },
    restricted: collection.restrictedContributionsCount,
    warnings,
  }
}
