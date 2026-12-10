import { useCallback, useEffect, useMemo, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import {
  AlertCircle,
  Loader2,
  LogOut,
  PackageCheck,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { fetchVisibleClaims } from '../lib/claims';
import { fetchAvailableItems, fetchMyItems } from '../lib/items';
import { findPossibleMatches } from '../lib/matching';
import type { ClaimRecord, ClaimStatus } from '../types/claim';
import type { AvailableItem, ItemRecord } from '../types/item';
import { ClaimModal } from './ClaimModal';
import { IncomingClaimsSection } from './IncomingClaimsSection';
import { MatchSuggestions } from './MatchSuggestions';
import { MyClaimsSection } from './MyClaimsSection';
import { RecoverySection } from './RecoverySection';
import { ReportFoundItemForm } from './ReportFoundItemForm';
import { ReportLostItemForm } from './ReportLostItemForm';
import { ReportsList } from './ReportsList';

interface DashboardProps {
  user: User;
  onSignOut: () => Promise<{ error: string | null }>;
}

type SelectedAction = 'lost' | 'found' | null;

export function Dashboard({ user, onSignOut }: DashboardProps) {
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);
  const [selectedAction, setSelectedAction] = useState<SelectedAction>(null);

  const [items, setItems] = useState<AvailableItem[]>([]);
  const [itemsLoading, setItemsLoading] = useState(true);
  const [itemsError, setItemsError] = useState<string | null>(null);

  const [myItems, setMyItems] = useState<ItemRecord[]>([]);
  const [myItemsLoading, setMyItemsLoading] = useState(true);
  const [myItemsError, setMyItemsError] = useState<string | null>(null);

  const [visibleClaims, setVisibleClaims] = useState<ClaimRecord[]>([]);
  const [claimsLoading, setClaimsLoading] = useState(true);
  const [claimsError, setClaimsError] = useState<string | null>(null);

  const [claimTargetItem, setClaimTargetItem] = useState<AvailableItem | null>(
    null,
  );

  const loadDashboardData = useCallback(async () => {
    setItemsLoading(true);
    setMyItemsLoading(true);
    setClaimsLoading(true);
    setItemsError(null);
    setMyItemsError(null);
    setClaimsError(null);

    const [availableRes, myItemsRes, claimsRes] = await Promise.all([
      fetchAvailableItems(),
      fetchMyItems(),
      fetchVisibleClaims(),
    ]);

    if (availableRes.error) {
      setItemsError(availableRes.error);
    } else {
      setItems(availableRes.data);
    }

    if (myItemsRes.error) {
      setMyItemsError(myItemsRes.error);
    } else {
      setMyItems(myItemsRes.data);
    }

    if (claimsRes.error) {
      setClaimsError(claimsRes.error);
    } else {
      setVisibleClaims(claimsRes.data);
    }

    setItemsLoading(false);
    setMyItemsLoading(false);
    setClaimsLoading(false);
  }, []);

  useEffect(() => {
    void loadDashboardData();
  }, [loadDashboardData]);

  const possibleMatches = useMemo(() => findPossibleMatches(items), [items]);

  const myItemsById = useMemo(() => {
    const map = new Map<string, ItemRecord>();
    for (const item of myItems) {
      map.set(item.id, item);
    }
    return map;
  }, [myItems]);

  const myClaims = useMemo(
    () => visibleClaims.filter((claim) => claim.claimant_id === user.id),
    [visibleClaims, user.id],
  );

  const myClaimStatusByItemId = useMemo(() => {
    const map = new Map<string, ClaimStatus>();
    for (const claim of myClaims) {
      map.set(claim.item_id, claim.status);
    }
    return map;
  }, [myClaims]);

  const incomingClaims = useMemo(
    () =>
      visibleClaims.filter(
        (claim) =>
          myItemsById.has(claim.item_id) && claim.claimant_id !== user.id,
      ),
    [visibleClaims, myItemsById, user.id],
  );

  async function handleSignOut() {
    setSignOutError(null);
    setSigningOut(true);
    const { error } = await onSignOut();
    if (error) {
      setSignOutError(error);
      setSigningOut(false);
    }
  }

  return (
    <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
              <span>Authenticated Campus Session</span>
            </div>

            <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Welcome,{' '}
              <span className="break-all text-blue-700">
                {user.email ?? 'Campus Member'}
              </span>
            </h1>

            <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base">
              You are signed in to RecoveryFlow. Choose an action below to report
              a missing item or turn in something you found on campus.
            </p>
          </div>

          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-xs transition-colors hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {signingOut ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <LogOut className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{signingOut ? 'Signing out...' : 'Sign Out'}</span>
          </button>
        </div>

        {signOutError && (
          <div
            role="alert"
            className="mt-6 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-red-600"
              aria-hidden="true"
            />
            <span>Could not sign out: {signOutError}</span>
          </div>
        )}
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
        <div
          className={`flex flex-col justify-between rounded-2xl border bg-white p-6 shadow-xs transition-all sm:p-7 ${
            selectedAction === 'lost'
              ? 'border-blue-600 ring-2 ring-blue-600/20'
              : 'border-slate-200'
          }`}
        >
          <div>
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
              <Search className="h-6 w-6" aria-hidden="true" />
            </span>
            <h2 className="mt-5 text-xl font-semibold text-slate-900">
              Lost an Item?
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base">
              Share where on campus you last saw your belongings so RecoveryFlow
              can match them against found reports.
            </p>
          </div>

          <button
            type="button"
            aria-expanded={selectedAction === 'lost'}
            onClick={() =>
              setSelectedAction((prev) => (prev === 'lost' ? null : 'lost'))
            }
            className="mt-6 inline-flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl bg-blue-700 px-6 py-3.5 text-sm font-semibold text-white shadow-sm shadow-blue-700/20 transition-all hover:bg-blue-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2 sm:text-base"
          >
            <Search className="h-5 w-5" aria-hidden="true" />
            <span>Report Lost Item</span>
          </button>
        </div>

        <div
          className={`flex flex-col justify-between rounded-2xl border bg-white p-6 shadow-xs transition-all sm:p-7 ${
            selectedAction === 'found'
              ? 'border-emerald-600 ring-2 ring-emerald-600/20'
              : 'border-slate-200'
          }`}
        >
          <div>
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <PackageCheck className="h-6 w-6" aria-hidden="true" />
            </span>
            <h2 className="mt-5 text-xl font-semibold text-slate-900">
              Found an Item?
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base">
              Log an item found in a classroom, library, or common area to help
              return it safely to its owner.
            </p>
          </div>

          <button
            type="button"
            aria-expanded={selectedAction === 'found'}
            onClick={() =>
              setSelectedAction((prev) => (prev === 'found' ? null : 'found'))
            }
            className="mt-6 inline-flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-sm font-semibold text-slate-900 shadow-sm transition-all hover:border-emerald-500 hover:bg-emerald-50/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 sm:text-base"
          >
            <PackageCheck
              className="h-5 w-5 text-emerald-700"
              aria-hidden="true"
            />
            <span>Report Found Item</span>
          </button>
        </div>
      </div>

      {selectedAction === 'lost' && (
        <div className="mt-8">
          <ReportLostItemForm
            onSuccess={() => {
              void loadDashboardData();
            }}
            onCancel={() => setSelectedAction(null)}
          />
        </div>
      )}

      {selectedAction === 'found' && (
        <div className="mt-8">
          <ReportFoundItemForm
            onSuccess={() => {
              void loadDashboardData();
            }}
            onCancel={() => setSelectedAction(null)}
          />
        </div>
      )}

      <MatchSuggestions
        matches={possibleMatches}
        loading={itemsLoading}
        error={itemsError}
        myClaimStatusByItemId={myClaimStatusByItemId}
        onClaimItem={setClaimTargetItem}
      />

      <ReportsList
        items={items}
        loading={itemsLoading}
        error={itemsError}
        myClaimStatusByItemId={myClaimStatusByItemId}
        onClaimItem={setClaimTargetItem}
        onRefresh={() => {
          void loadDashboardData();
        }}
      />

      <IncomingClaimsSection
        claims={incomingClaims}
        myItemsById={myItemsById}
        loading={claimsLoading || myItemsLoading}
        error={claimsError ?? myItemsError}
        onReviewed={() => {
          void loadDashboardData();
        }}
      />

      <MyClaimsSection
        claims={myClaims}
        loading={claimsLoading}
        error={claimsError}
        onRefresh={() => {
          void loadDashboardData();
        }}
      />

      <RecoverySection
        myItems={myItems}
        loading={myItemsLoading}
        error={myItemsError}
        onRecovered={() => {
          void loadDashboardData();
        }}
      />

      <ClaimModal
        item={claimTargetItem}
        onClose={() => setClaimTargetItem(null)}
        onSubmitted={() => {
          void loadDashboardData();
        }}
      />
    </section>
  );
}
