export const statuses = ['draft', 'active', 'archived'] as const
export type Status = (typeof statuses)[number]
export type Fields = {
  name: string
  client_name: string | null
  description: string
  original_request: string
  status: Status
}
export type Summary = Pick<Fields, 'name' | 'client_name' | 'status'> & {
  id: string
  created_at: string
  updated_at: string
  version: number
}
export type Project = Summary & Fields
