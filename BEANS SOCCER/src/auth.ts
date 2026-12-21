export type Account = {
  name: string
  xp: number
  wins: number
  losses: number
  matches: number
}

async function request(action: string, body?: object) {
  const response = await fetch('/api/auth/' + action, {
    method: body ? 'POST' : 'GET',
    headers: {'Content-Type': 'application/json'},
    credentials: 'same-origin',
    cache: 'no-store',
    body: body ? JSON.stringify(body) : undefined,
  })
  const result = await response.json().catch(() => null)
  if (!result || !response.ok) throw new Error(result?.error || 'Account server unavailable.')
  return result.account
}

export const me = (): Promise<Account | null> => request('me')
export const login = (name:string, password:string): Promise<Account> => request('login',{name,password})
export const register = (name:string, password:string): Promise<Account> => request('register',{name,password})
export async function logout(): Promise<void> { await request('logout',{}) }
