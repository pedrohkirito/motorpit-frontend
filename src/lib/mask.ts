import type { UseFormRegisterReturn } from "react-hook-form"

/** Aplica uma máscara a um campo registrado no React Hook Form (campo não controlado). */
export function withMask<T extends string>(
  registration: UseFormRegisterReturn<T>,
  format: (value: string) => string,
): UseFormRegisterReturn<T> {
  return {
    ...registration,
    onChange: (event: { target: { value?: unknown }; type?: unknown }) => {
      const target = event.target as { value: string }
      const formatted = format(String(target.value ?? ""))
      if (formatted !== target.value) target.value = formatted
      return registration.onChange(event)
    },
  }
}
