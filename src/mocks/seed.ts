/** Dados iniciais da API simulada: a "oficina piloto" (company 1). */
export interface MockCompany {
  id: string
  name: string
}

export interface MockState {
  schemaVersion: number
  company: MockCompany
}

export function createSeed(): MockState {
  return {
    schemaVersion: 1,
    company: { id: "company-1", name: "Oficina Piloto" },
  }
}
