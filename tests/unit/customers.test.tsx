import { describe, expect, it, vi } from "vitest"
import { screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { customersApi } from "@/features/customers/api"
import {
  customerSchema,
  customerToForm,
  formToCustomerInput,
} from "@/features/customers/customer-form"
import { formToVehicleInput, vehicleSchema, vehicleToForm } from "@/features/customers/vehicle-form"
import { CustomersList } from "@/features/customers/customers-list"
import { CustomerDetail } from "@/features/customers/customer-detail"
import { VehicleDetail } from "@/features/customers/vehicle-detail"
import { GlobalSearch, resultHref } from "@/features/customers/global-search"
import { formatAddress } from "@/lib/address"
import { db } from "@/mocks/db"
import { loginAs, renderWithClient } from "./utils"

const push = vi.fn()
let params = new URLSearchParams()
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn() }),
  usePathname: () => "/clientes/",
  useSearchParams: () => params,
}))

describe("formulários de cliente e veículo", () => {
  it("valida CPF/CNPJ conforme o tipo", () => {
    const base = customerToForm(null)
    expect(
      customerSchema.safeParse({ ...base, name: "Ana", document: "529.982.247-25" }).success,
    ).toBe(true)
    expect(
      customerSchema.safeParse({ ...base, name: "Ana", document: "11.222.333/0001-81" }).success,
    ).toBe(false)
    expect(
      customerSchema.safeParse({
        ...base,
        type: "PJ",
        name: "Empresa",
        document: "11.222.333/0001-81",
      }).success,
    ).toBe(true)
    expect(customerSchema.safeParse({ ...base, name: "Ana", phone: "123" }).success).toBe(false)
  })

  it("converte para o formato da API", () => {
    const input = formToCustomerInput({
      ...customerToForm(null),
      name: " Ana ",
      document: "529.982.247-25",
      phone: "(48) 99999-8888",
    })
    expect(input).toMatchObject({
      name: "Ana",
      document: "52998224725",
      phone: "48999998888",
      address: null,
      email: null,
    })
    const v = formToVehicleInput(
      {
        ...vehicleToForm(null),
        plate: "abc-1d23",
        brand: "VW",
        model: "Gol",
        year: "2018",
        mileage: "85.000",
      },
      "c1",
    )
    expect(v).toMatchObject({
      plate: "ABC1D23",
      year: 2018,
      mileage: 85000,
      customerId: "c1",
      fuel: null,
    })
    expect(
      vehicleSchema.safeParse({ ...vehicleToForm(null), plate: "XX", brand: "a", model: "b" })
        .success,
    ).toBe(false)
    expect(
      vehicleSchema.safeParse({
        ...vehicleToForm(null),
        plate: "ABC1234",
        brand: "a",
        model: "b",
        year: "1800",
      }).success,
    ).toBe(false)
  })

  it("formata endereço", () => {
    expect(
      formatAddress({
        zipCode: "88117000",
        street: "Rua A",
        number: "10",
        complement: "ap 1",
        district: "Centro",
        city: "São José",
        state: "SC",
      }),
    ).toBe("Rua A, 10 - ap 1 · Centro, São José/SC · CEP 88117-000")
    expect(formatAddress(null)).toBe("")
  })
})

describe("API de clientes e veículos (simulada)", () => {
  it("busca por nome, telefone, documento e placa parcial", async () => {
    loginAs("admin")
    expect((await customersApi.list({ q: "maria" })).data[0]?.name).toBe("Maria da Silva")
    expect((await customersApi.list({ q: "1D2" })).data[0]?.name).toBe("Maria da Silva")
    expect((await customersApi.list({ q: "11.222.333" })).data[0]?.type).toBe("PJ")
    const r = await customersApi.search("abc1")
    expect(r.results[0]).toMatchObject({ type: "vehicle", title: "ABC-1D23" })
    expect(resultHref(r.results[0]!)).toBe("/veiculos/detalhe/?id=veh-1")
  })

  it("recusa placa duplicada ativa", async () => {
    loginAs("admin")
    await expect(
      customersApi.createVehicle({
        customerId: "cust-2",
        plate: "abc-1d23",
        brand: "x",
        model: "y",
        year: null,
        color: null,
        fuel: null,
        chassis: null,
        mileage: null,
        notes: null,
      }),
    ).rejects.toMatchObject({ status: 409, code: "PLACA_DUPLICADA" })
  })

  it("transfere veículo mantendo histórico de donos", async () => {
    loginAs("admin")
    const v = await customersApi.transferVehicle("veh-1", "cust-2")
    expect(v.customerName).toBe("Transportes Kobrasol Ltda")
    const h = await customersApi.vehicleHistory("veh-1")
    expect(h.ownerships.map((o) => o.customerId)).toEqual(["cust-2", "cust-1"])
    expect((await customersApi.get("cust-2")).vehicleCount).toBe(2)
  })

  it("inativa e reativa cliente", async () => {
    loginAs("admin")
    expect((await customersApi.deactivate("cust-1")).active).toBe(false)
    expect((await customersApi.list({ active: true })).data.map((c) => c.id)).not.toContain(
      "cust-1",
    )
    expect((await customersApi.activate("cust-1")).active).toBe(true)
    await expect(customersApi.get("nao-existe")).rejects.toMatchObject({ status: 404 })
  })
})

describe("telas de clientes", () => {
  it("lista, busca e cadastra cliente", async () => {
    loginAs("admin")
    renderWithClient(<CustomersList />)
    expect(await screen.findByText("Maria da Silva")).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Novo cliente" }))
    const dialog = await screen.findByRole("dialog")
    await userEvent.type(within(dialog).getByLabelText("Nome"), "José Pereira")
    await userEvent.type(within(dialog).getByLabelText("Telefone / WhatsApp"), "48988887777")
    await userEvent.click(within(dialog).getByRole("button", { name: "Salvar cliente" }))
    await waitFor(() =>
      expect(push).toHaveBeenCalledWith(expect.stringMatching(/^\/clientes\/detalhe\/\?id=/)),
    )
    expect(db().customers.some((c) => c.name === "José Pereira" && c.phone === "48988887777")).toBe(
      true,
    )
  })

  it("ficha do cliente cadastra veículo", async () => {
    loginAs("admin")
    params = new URLSearchParams("id=cust-1")
    renderWithClient(<CustomerDetail />)
    expect(await screen.findByRole("heading", { name: /Maria da Silva/ })).toBeInTheDocument()
    expect((await screen.findAllByText("ABC-1D23")).length).toBeGreaterThan(0)
    await userEvent.click(screen.getByRole("button", { name: "Novo veículo" }))
    const dialog = await screen.findByRole("dialog")
    await userEvent.type(within(dialog).getByLabelText("Placa"), "xyz9a88")
    await userEvent.type(within(dialog).getByLabelText("Marca"), "Honda")
    await userEvent.type(within(dialog).getByLabelText("Modelo"), "Civic")
    await userEvent.click(within(dialog).getByRole("button", { name: "Salvar veículo" }))
    expect(await screen.findByText("XYZ-9A88")).toBeInTheDocument()
  })

  it("ficha do veículo mostra dono e transfere", async () => {
    loginAs("admin")
    params = new URLSearchParams("id=veh-1")
    renderWithClient(<VehicleDetail />)
    expect(
      (await screen.findAllByText("Maria da Silva", { selector: "a" })).length,
    ).toBeGreaterThan(0)
    await userEvent.click(screen.getByRole("button", { name: "Transferir" }))
    const dialog = await screen.findByRole("dialog")
    await userEvent.click(await within(dialog).findByText("Transportes Kobrasol Ltda"))
    await userEvent.click(within(dialog).getByRole("button", { name: /Transferir para/ }))
    await waitFor(() =>
      expect(db().vehicles.find((v) => v.id === "veh-1")?.customerId).toBe("cust-2"),
    )
  })
})

describe("busca global", () => {
  it("acha pela placa e navega", async () => {
    loginAs("admin")
    renderWithClient(<GlobalSearch />)
    await userEvent.keyboard("/")
    expect(screen.getByLabelText("Busca global")).toHaveFocus()
    await userEvent.type(screen.getByLabelText("Busca global"), "qwe4")
    expect(await screen.findByText("QWE-4567")).toBeInTheDocument()
    await userEvent.keyboard("{Enter}")
    expect(push).toHaveBeenCalledWith("/veiculos/detalhe/?id=veh-2")
  })
})
