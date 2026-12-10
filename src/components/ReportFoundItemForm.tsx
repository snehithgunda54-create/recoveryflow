import type { ItemRecord } from '../types/item';
import { ItemReportForm } from './ItemReportForm';

interface ReportFoundItemFormProps {
  onSuccess?: (item: ItemRecord) => void;
  onCancel?: () => void;
}

export function ReportFoundItemForm({
  onSuccess,
  onCancel,
}: ReportFoundItemFormProps) {
  return (
    <ItemReportForm
      itemType="found"
      onSuccess={onSuccess}
      onCancel={onCancel}
    />
  );
}
