import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import {
  AlertCircle,
  Loader2,
  LogOut,
  PackageCheck,
  Search,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { fetchVisibleClaims } from '../lib/claims';
import { fetchAvailableItems, fetchMyItems } from '../lib/items';
import { findPossibleMatches } from '../lib/matching';
import {
  resolveUserDisplayName,
  type UserProfile,
} from '../lib/userDisplayName';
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
import { TiltCard } from './ui/TiltCard';

interface DashboardProps {
  user: User;
  profile?: UserProfile | null;
  onSignOut: () => Promise<{ error: string | null }>;
}

type SelectedAction = 'lost' | 'found' | null;

export function Dashboard({ user, profile, onSignOut }: DashboardProps) {
  const displayName = resolveUserDisplayName(user, profile);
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
  const isMountedRef = useRef(true);
  const requestIdRef = useRef(0);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const loadDashboardData = useCallback(async () => {
    const currentRequestId = ++requestIdRef.current;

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

    if (!isMountedRef.current || currentRequestId !== requestIdRef.current) {
      return;
    }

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

  const recoveredTotal = useMemo(
    () => myItems.filter((item) => item.status === 'recovered').length,
    [myItems],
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
    <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
      <div className="rf-glass-elevated rounded-3xl p-6 sm:p-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-200">
              <ShieldCheck
                className="h-3.5 w-3.5 text-emerald-300"
                aria-hidden="true"
              />
              <span>Authenticated Campus Session</span>
            </div>

            <h1 className="mt-4 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Hello,{' '}
              <span className="break-all bg-gradient-to-r from-blue-300 to-cyan-200 bg-clip-text text-transparent">
                {displayName}
              </span>
              !
            </h1>

            <p className="mt-2 text-sm leading-relaxed text-slate-300 sm:text-base">
              You are signed in to RecoveryFlow. Choose an action below to report
              a missing item or turn in something you found on campus.
            </p>
          </div>

          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-slate-100 transition-colors hover:border-cyan-400/40 hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {signingOut ? (
              <Loader2 className="h-4 w-4 animate-spin text-cyan-300" aria-hidden="true" />
            ) : (
              <LogOut className="h-4 w-4 text-slate-300" aria-hidden="true" />
            )}
            <span>{signingOut ? 'Signing out...' : 'Sign Out'}</span>
          </button>
        </div>

        {/* Campus Profile & Activity Strip */}
        <div
          aria-label="Campus profile summary"
          className="mt-6 grid grid-cols-2 gap-3 border-t border-white/10 pt-5 sm:grid-cols-4"
        >
          <div className="rf-glass-subcard rounded-2xl px-4 py-3">
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-400">
              <UserCheck className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
              <span>Campus Profile</span>
            </div>
            <p className="mt-1 truncate text-sm font-semibold text-white">
              Verified Member
            </p>
          </div>

          <div className="rf-glass-subcard rounded-2xl px-4 py-3">
            <p className="text-xs font-medium text-slate-400">Your Reports</p>
            <p className="mt-1 text-lg font-bold text-white">{myItems.length}</p>
          </div>

          <div className="rf-glass-subcard rounded-2xl px-4 py-3">
            <p className="text-xs font-medium text-slate-400">Submitted Claims</p>
            <p className="mt-1 text-lg font-bold text-cyan-300">
              {myClaims.length}
            </p>
          </div>

          <div className="rf-glass-subcard rounded-2xl px-4 py-3">
            <p className="text-xs font-medium text-slate-400">Recovered</p>
            <p className="mt-1 text-lg font-bold text-emerald-300">
              {recoveredTotal}
            </p>
          </div>
        </div>

        {signOutError && (
          <div
            role="alert"
            className="mt-6 flex items-start gap-2.5 rounded-xl border border-rose-400/35 bg-rose-950/70 px-4 py-3 text-sm text-rose-100"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-rose-400"
              aria-hidden="true"
            />
            <span>Could not sign out: {signOutError}</span>
          </div>
        )}
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
        <TiltCard>
          <div
            className={`rf-glass flex h-full flex-col justify-between rounded-3xl p-6 transition-all sm:p-7 ${
              selectedAction === 'lost'
                ? 'border-cyan-400/70 shadow-[0_0_36px_rgba(34,211,238,0.22)] ring-2 ring-cyan-400/30'
                : 'hover:border-cyan-400/35'
            }`}
          >
            <div>
              <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-cyan-400/30 bg-cyan-500/15 text-cyan-300 shadow-[0_0_24px_rgba(34,211,238,0.18)]">
                <Search className="h-6 w-6" aria-hidden="true" />
              </span>
              <h2 className="mt-5 text-xl font-semibold text-white">
                Lost an Item?
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-300 sm:text-base">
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
              className="mt-6 inline-flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 px-6 py-3.5 text-sm font-semibold text-white shadow-[0_8px_24px_-6px_rgba(34,211,238,0.45)] transition-all hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 sm:text-base"
            >
              <Search className="h-5 w-5" aria-hidden="true" />
              <span>Report Lost Item</span>
            </button>
          </div>
        </TiltCard>

        <TiltCard>
          <div
            className={`rf-glass flex h-full flex-col justify-between rounded-3xl p-6 transition-all sm:p-7 ${
              selectedAction === 'found'
                ? 'border-emerald-400/70 shadow-[0_0_36px_rgba(16,185,129,0.22)] ring-2 ring-emerald-400/30'
                : 'hover:border-emerald-400/35'
            }`}
          >
            <div>
              <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-emerald-400/30 bg-emerald-500/15 text-emerald-300 shadow-[0_0_24px_rgba(16,185,129,0.18)]">
                <PackageCheck className="h-6 w-6" aria-hidden="true" />
              </span>
              <h2 className="mt-5 text-xl font-semibold text-white">
                Found an Item?
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-300 sm:text-base">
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
              className="mt-6 inline-flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-6 py-3.5 text-sm font-semibold text-emerald-100 transition-all hover:border-emerald-300/60 hover:bg-emerald-500/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 sm:text-base"
            >
              <PackageCheck
                className="h-5 w-5 text-emerald-300"
                aria-hidden="true"
              />
              <span>Report Found Item</span>
            </button>
          </div>
        </TiltCard>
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
