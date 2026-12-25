import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import Step1 from '@/components/assessment/steps/step-1'
import type { Step1Data } from '@/components/assessment/steps/step-1'

describe('Step1', () => {
  it('renders all form fields', () => {
    const onChange = vi.fn()
    render(<Step1 data={{}} onChange={onChange} />)

    expect(screen.getByPlaceholderText('e.g. Aria')).toBeDefined() // hunter name
    expect(screen.getByRole('spinbutton')).toBeDefined() // age
    expect(screen.getByRole('combobox')).toBeDefined() // timezone
    expect(screen.getAllByRole('radio').length).toBe(2) // preferred units
  })

  it('shows a validation error when the hunter name is blank', async () => {
    const onChange = vi.fn()
    render(<Step1 data={{}} onChange={onChange} />)

    const nameInput = screen.getByPlaceholderText('e.g. Aria') as HTMLInputElement
    fireEvent.change(nameInput, { target: { value: 'Aria' } })
    fireEvent.change(nameInput, { target: { value: '' } })

    // Submit to trigger react-hook-form validation (default mode is onSubmit)
    fireEvent.submit(screen.getByPlaceholderText('e.g. Aria').closest('form')!)

    expect(await screen.findByText(/Hunter name is required/i)).toBeDefined()
  })

  it('rejects ages below 18', async () => {
    const onChange = vi.fn()
    render(<Step1 data={{}} onChange={onChange} />)

    const ageInput = screen.getByRole('spinbutton') as HTMLInputElement
    fireEvent.change(ageInput, { target: { value: '17' } })

    // Submit to trigger react-hook-form validation (default mode is onSubmit)
    fireEvent.submit(screen.getByPlaceholderText('e.g. Aria').closest('form')!)

    expect(await screen.findByText(/Must be 18 or older/i)).toBeDefined()
  })

  it('calls onChange with the form values on valid submit', async () => {
    const onChange = vi.fn()
    render(<Step1 data={{}} onChange={onChange} />)

    const nameInput = screen.getByPlaceholderText('e.g. Aria') as HTMLInputElement
    fireEvent.change(nameInput, { target: { value: 'Aria' } })

    const form = screen.getByPlaceholderText('e.g. Aria').closest('form')
    fireEvent.submit(form!)

    await new Promise((r) => setTimeout(r, 0))
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenCalledWith({
      hunter_name: 'Aria',
      age: 18,
      timezone: 'UTC',
      preferred_units: 'metric',
    } as Partial<Step1Data>)
  })

  it('switches preferred units when the imperial radio is clicked', async () => {
    const onChange = vi.fn()
    render(<Step1 data={{ preferred_units: 'metric' }} onChange={onChange} />)

    const nameInput = screen.getByPlaceholderText('e.g. Aria') as HTMLInputElement
    fireEvent.change(nameInput, { target: { value: 'Aria' } })

    const radios = screen.getAllByRole('radio')
    const imperial = radios.find(
      (radio) => (radio as HTMLInputElement).value === 'imperial'
    )
    expect(imperial).toBeDefined()
    fireEvent.click(imperial!)

    const form = screen.getByPlaceholderText('e.g. Aria').closest('form')
    fireEvent.submit(form!)

    await new Promise((r) => setTimeout(r, 0))
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ preferred_units: 'imperial' })
    )
  })
})
