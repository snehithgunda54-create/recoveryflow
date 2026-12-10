import type { LucideIcon } from 'lucide-react';
import { ClipboardList, ShieldCheck, Sparkles } from 'lucide-react';

export interface RecoveryStep {
  number: string;
  title: string;
  description: string;
  icon: LucideIcon;
}

export const recoverySteps: RecoveryStep[] = [
  {
    number: '01',
    title: 'Report Your Item',
    description:
      'Submit a quick lost or found report with key item details and the campus building or area where it was last seen.',
    icon: ClipboardList,
  },
  {
    number: '02',
    title: 'Smart AI Matching',
    description:
      'RecoveryFlow analyzes descriptions, categories, and campus locations to surface high-confidence matches automatically.',
    icon: Sparkles,
  },
  {
    number: '03',
    title: 'Verify & Recover',
    description:
      'Confirm ownership with simple identifying details and coordinate a safe return at a trusted campus pickup spot.',
    icon: ShieldCheck,
  },
];
