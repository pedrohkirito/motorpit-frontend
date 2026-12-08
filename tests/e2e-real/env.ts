/** Admin criado pelo seed do backend (SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD). */
export const ADMIN = {
  email: process.env.REAL_ADMIN_EMAIL ?? "admin@motorpit.local",
  password: process.env.REAL_ADMIN_PASSWORD ?? "motorpit123",
}
