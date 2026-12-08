import { AccountsPage } from "@/features/finance/accounts-page"

export const metadata = { title: "Contas a receber" }

export default function Page() {
  return <AccountsPage kind="receivables" />
}
