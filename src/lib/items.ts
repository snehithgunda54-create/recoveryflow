import { supabase } from './supabase';
import type {
  AvailableItem,
  CreateItemReportInput,
  ItemRecord,
} from '../types/item';

function formatItemInsertError(message: string): string {
  const normalized = message.toLowerCase();

  if (
    normalized.includes('row-level security') ||
    normalized.includes('permission denied')
  ) {
    return 'You must be signed in with a valid campus session to submit a report.';
  }

  if (normalized.includes('check constraint')) {
    return 'Please verify all required fields are filled out with valid values.';
  }

  return message;
}

export async function createItemReport(
  input: CreateItemReportInput,
): Promise<{ data: ItemRecord | null; error: string | null }> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      data: null,
      error: 'Your session has expired. Please sign in again to submit a report.',
    };
  }

  const itemName = input.itemName.trim();
  const category = input.category.trim();
  const description = input.description.trim();
  const location = input.location.trim();
  const reportDate = input.reportDate.trim();

  if (!itemName || !category || !description || !location || !reportDate) {
    return {
      data: null,
      error: 'Please fill in all required fields before submitting.',
    };
  }

  // Note: status is enforced as 'open' by table DEFAULT 'open' and the INSERT RLS policy,
  // because column-level INSERT privileges omit status to prevent tampering.
  const { data, error } = await supabase
    .from('items')
    .insert({
      user_id: user.id,
      item_name: itemName,
      category,
      description,
      image_url: null,
      location,
      report_date: reportDate,
      item_type: input.itemType,
    })
    .select()
    .single<ItemRecord>();

  if (error) {
    return {
      data: null,
      error: formatItemInsertError(error.message),
    };
  }

  return { data, error: null };
}

export async function fetchAvailableItems(): Promise<{
  data: AvailableItem[];
  error: string | null;
}> {
  const { data, error } = await supabase.rpc('get_available_items');

  if (error) {
    const normalized = error.message.toLowerCase();
    if (normalized.includes('authentication required')) {
      return {
        data: [],
        error: 'Please sign in to view available campus reports.',
      };
    }

    return {
      data: [],
      error: error.message,
    };
  }

  return {
    data: (data ?? []) as AvailableItem[],
    error: null,
  };
}

export async function fetchMyItems(): Promise<{
  data: ItemRecord[];
  error: string | null;
}> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      data: [],
      error: 'Please sign in to view your reported items.',
    };
  }

  const { data, error } = await supabase
    .from('items')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    return {
      data: [],
      error: error.message,
    };
  }

  return {
    data: (data ?? []) as ItemRecord[],
    error: null,
  };
}
