
export type Category =
  | 'hardware'
  | 'software'
  | 'access'
  | 'other'

export type Status =
  | 'new'
  | 'in_review'
  | 'approved'
  | 'fulfilled'
  | 'rejected'

export interface TrackerRecord {
  id: number
  title: string
  description: string
  owner: string
  category: Category
  status: Status
  updatedAt: string
}
