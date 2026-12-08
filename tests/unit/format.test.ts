import { describe, expect, it } from "vitest"
import {
  addDaysISO,
  addMonthsISO,
  formatCep,
  formatCpfCnpj,
  formatDate,
  formatDateTime,
  formatNumber,
  formatPhone,
  formatPlate,
  todayISO,
} from "@/lib/format"

describe("format", () => {
  it("formata datas no fuso de São Paulo", () => {
    expect(formatDate("2026-12-08")).toBe("08/12/2026")
    expect(formatDate("2026-12-08T02:00:00Z")).toBe("07/12/2026")
    expect(formatDateTime("2026-12-08T17:30:00Z")).toBe("08/12/2026 14:30")
    expect(formatDate(null)).toBe("—")
    expect(formatDate("invalida")).toBe("—")
    expect(formatDateTime(undefined)).toBe("—")
  })

  it("calcula hoje e soma dias/meses", () => {
    expect(todayISO(new Date("2026-12-09T01:00:00Z"))).toBe("2026-12-08")
    expect(addDaysISO("2026-12-30", 3)).toBe("2027-01-02")
    expect(addMonthsISO("2026-01-31", 1)).toBe("2026-02-28")
    expect(addMonthsISO("2026-11-15", 2)).toBe("2027-01-15")
  })

  it("formata documentos e contatos", () => {
    expect(formatCpfCnpj("52998224725")).toBe("529.982.247-25")
    expect(formatCpfCnpj("11222333000181")).toBe("11.222.333/0001-81")
    expect(formatPhone("48999998888")).toBe("(48) 99999-8888")
    expect(formatPhone("4833334444")).toBe("(48) 3333-4444")
    expect(formatPhone("48")).toBe("48")
    expect(formatPhone("48999")).toBe("(48) 999")
    expect(formatCep("88117000")).toBe("88117-000")
    expect(formatPlate("abc1d23")).toBe("ABC-1D23")
    expect(formatPlate("ab")).toBe("AB")
    expect(formatNumber(1.5)).toBe("1,5")
    expect(formatNumber(null)).toBe("—")
  })
})
