import type { Role } from "@/lib/permissions"

export interface Session {
  user: { id: string; name: string; email: string }
  company: { id: string; name: string }
  role: Role
  permissions?: string[]
}

export interface LoginInput {
  email: string
  password: string
}
