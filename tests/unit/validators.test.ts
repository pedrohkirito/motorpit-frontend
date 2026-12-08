import { describe, expect, it } from "vitest"
import {
  isValidCep,
  isValidCnpj,
  isValidCpf,
  isValidCpfOrCnpj,
  isValidEmail,
  isValidPhone,
  isValidPlate,
  normalizePlate,
} from "@/lib/validators"

describe("validators", () => {
  it("valida CPF", () => {
    expect(isValidCpf("529.982.247-25")).toBe(true)
    expect(isValidCpf("529.982.247-24")).toBe(false)
    expect(isValidCpf("111.111.111-11")).toBe(false)
    expect(isValidCpf("123")).toBe(false)
  })

  it("valida CNPJ", () => {
    expect(isValidCnpj("11.222.333/0001-81")).toBe(true)
    expect(isValidCnpj("11.222.333/0001-80")).toBe(false)
    expect(isValidCnpj("00000000000000")).toBe(false)
    expect(isValidCpfOrCnpj("11222333000181")).toBe(true)
    expect(isValidCpfOrCnpj("52998224725")).toBe(true)
    expect(isValidCpfOrCnpj("123456")).toBe(false)
  })

  it("normaliza e valida placas antigas e Mercosul", () => {
    expect(normalizePlate("abc-1d23")).toBe("ABC1D23")
    expect(isValidPlate("ABC-1234")).toBe(true)
    expect(isValidPlate("abc1d23")).toBe(true)
    expect(isValidPlate("AB12345")).toBe(false)
  })

  it("valida telefone, CEP e e-mail", () => {
    expect(isValidPhone("(48) 99999-8888")).toBe(true)
    expect(isValidPhone("9999")).toBe(false)
    expect(isValidCep("88117-000")).toBe(true)
    expect(isValidCep("8811")).toBe(false)
    expect(isValidEmail("a@b.com")).toBe(true)
    expect(isValidEmail("a@b")).toBe(false)
  })
})
