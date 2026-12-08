import { describe, expect, it } from "vitest"
import {
  centsToInput,
  formatCents,
  multiplyCents,
  parseToCents,
  splitInstallments,
  sumCents,
} from "@/lib/money"

describe("money", () => {
  it("formata centavos em reais", () => {
    expect(formatCents(123456)).toBe("R$ 1.234,56")
    expect(formatCents(0)).toBe("R$ 0,00")
    expect(formatCents(-500)).toBe("-R$ 5,00")
    expect(formatCents(null)).toBe("—")
  })

  it("converte para texto de edição", () => {
    expect(centsToInput(123456)).toBe("1.234,56")
    expect(centsToInput(undefined)).toBe("")
  })

  it.each([
    ["1.234,56", 123456],
    ["1234,5", 123450],
    ["1234.56", 123456],
    ["R$ 10", 1000],
    ["0,01", 1],
    ["1.234", 123400],
    ["1.234.567", 123456700],
    ["-2,50", -250],
    ["", null],
    ["abc", null],
    ["1,234", null],
  ])("parseToCents(%s) = %s", (input, expected) => {
    expect(parseToCents(input)).toBe(expected)
  })

  it("aceita número", () => {
    expect(parseToCents(12.345)).toBe(1235)
    expect(parseToCents(null)).toBeNull()
    expect(parseToCents(Number.NaN)).toBeNull()
  })

  it("multiplica quantidade decimal arredondando ao centavo", () => {
    expect(multiplyCents(3333, 1.5)).toBe(5000)
    expect(multiplyCents(1000, 3)).toBe(3000)
  })

  it("divide parcelas com ajuste de centavos na última", () => {
    expect(splitInstallments(10000, 3)).toEqual([3333, 3333, 3334])
    expect(sumCents(splitInstallments(10001, 4))).toBe(10001)
    expect(splitInstallments(500, 1)).toEqual([500])
    expect(() => splitInstallments(100, 0)).toThrow()
  })
})
