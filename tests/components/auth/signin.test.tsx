import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useRouter } from 'next/navigation'
import SignInPage from '@/app/auth/signin/page'

vi.mock('next/navigation', () => {
  const router = { push: vi.fn(), refresh: vi.fn() }
  return {
    useRouter: () => router,
    usePathname: () => '/auth/signin',
    useSearchParams: () => new URLSearchParams(),
  }
})

function renderSignIn() {
  const fetchMock = vi.fn()
  globalThis.fetch = fetchMock as unknown as typeof fetch
  const routerPush = vi.mocked(useRouter)().push
  return { fetchMock, routerPush, utils: render(<SignInPage />) }
}

beforeEach(() => {
  vi.spyOn(window, 'alert').mockImplementation(() => {})
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('SignInPage', () => {
  it('renders the sign-in form', () => {
    const { utils } = renderSignIn()

    expect(screen.getByRole('heading', { name: /Sign In/i })).toBeDefined()
    expect(screen.getByPlaceholderText('you@example.com')).toBeDefined()
    expect(screen.getByPlaceholderText('••••••••')).toBeDefined()
    expect(screen.getByRole('button', { name: /Sign In/i })).toBeDefined()
    expect(screen.getByText(/Create an account/i)).toBeDefined()
    utils.unmount()
  })

  it('shows validation errors when submitted with empty fields', async () => {
    renderSignIn()

    fireEvent.click(screen.getByRole('button', { name: /Sign In/i }))

    expect(await screen.findByText(/Invalid email address/i)).toBeDefined()
    expect(await screen.findByText(/Password is required/i)).toBeDefined()
  })

  it('submits credentials and redirects on success', async () => {
    const { fetchMock, routerPush } = renderSignIn()
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({}) })

    const email = screen.getByPlaceholderText('you@example.com') as HTMLInputElement
    const password = screen.getByPlaceholderText('••••••••') as HTMLInputElement
    fireEvent.change(email, { target: { value: 'hunter@example.com' } })
    fireEvent.change(password, { target: { value: 'secret-password' } })

    fireEvent.click(screen.getByRole('button', { name: /Sign In/i }))

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))
    expect(fetchMock).toHaveBeenCalledWith('/api/auth/signin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'hunter@example.com', password: 'secret-password' }),
    })
    await waitFor(() => expect(routerPush).toHaveBeenCalledWith('/dashboard'))
  })

  it('shows the API error when sign-in fails', async () => {
    const { fetchMock } = renderSignIn()
    fetchMock.mockResolvedValue({
      ok: false,
      json: async () => ({ error: 'Invalid email or password' }),
    })

    const email = screen.getByPlaceholderText('you@example.com') as HTMLInputElement
    const password = screen.getByPlaceholderText('••••••••') as HTMLInputElement
    fireEvent.change(email, { target: { value: 'hunter@example.com' } })
    fireEvent.change(password, { target: { value: 'wrong-password' } })

    fireEvent.click(screen.getByRole('button', { name: /Sign In/i }))

    await waitFor(() =>
      expect(screen.getByText(/Invalid email or password/i)).toBeDefined()
    )
    expect(window.alert).not.toHaveBeenCalled()
  })
})
