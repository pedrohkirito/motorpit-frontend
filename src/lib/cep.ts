import { onlyDigits } from "@/lib/format"

export interface CepResult {
  street: string
  district: string
  city: string
  state: string
  /** Código IBGE do município. */
  cityCode: string
}

/** Busca de CEP opcional via ViaCEP. Devolve null se não achar ou se der erro. */
export async function lookupCep(cep: string): Promise<CepResult | null> {
  const digits = onlyDigits(cep)
  if (digits.length !== 8) return null
  try {
    const res = await fetch(`https://viacep.com.br/ws/${digits}/json/`)
    if (!res.ok) return null
    const body = (await res.json()) as {
      erro?: boolean
      logradouro?: string
      bairro?: string
      localidade?: string
      uf?: string
      ibge?: string
    }
    if (body.erro) return null
    return {
      street: body.logradouro ?? "",
      district: body.bairro ?? "",
      city: body.localidade ?? "",
      state: body.uf ?? "",
      cityCode: body.ibge ?? "",
    }
  } catch {
    return null
  }
}
