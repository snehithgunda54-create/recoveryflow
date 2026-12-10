import type { ItemRecord } from '../types/item';
import { ItemReportForm } from './ItemReportForm';

interface ReportLostItemFormProps {
  onSuccess?: (item: ItemRecord) => void;
  onCancel?: () => void;
}

export function ReportLostItemForm({
  onSuccess,
  onCancel,
}: ReportLostItemFormProps) {
  return (
    <ItemReportForm
      itemType="lost"
      onSuccess={onSuccess}
      onCancel={onCancel}
    />
  );
}
