export type ItemType = 'lost' | 'found';

export type ItemStatus = 'open' | 'matched' | 'claimed' | 'recovered';

export interface ItemRecord {
  id: string;
  user_id: string;
  item_name: string;
  category: string;
  description: string;
  image_url: string | null;
  location: string;
  report_date: string;
  item_type: ItemType;
  status: ItemStatus;
  created_at: string;
}

export interface AvailableItem {
  id: string;
  item_name: string;
  category: string;
  description: string;
  image_url: string | null;
  location: string;
  report_date: string;
  item_type: ItemType;
  status: ItemStatus;
  created_at: string;
  is_owner: boolean;
}

export interface CreateItemReportInput {
  itemName: string;
  category: string;
  description: string;
  location: string;
  reportDate: string;
  itemType: ItemType;
}

export const ITEM_CATEGORIES = [
  'Electronics',
  'Keys & Access Cards',
  'Wallets & Student IDs',
  'Bags & Backpacks',
  'Books & Stationery',
  'Clothing & Accessories',
  'Water Bottles & Personal Items',
  'Other',
] as const;
