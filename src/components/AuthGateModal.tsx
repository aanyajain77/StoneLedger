import { useState, type FormEvent } from 'react';
import { Lock, ShieldCheck, X } from 'lucide-react';
import type { AuthState } from '../types';

interface AuthGateModalProps {
  open: boolean;
  auth: AuthState;
  actionHint?: string;
  onClose: () => void;
  onSuccess: (token: string, configured: boolean) => void;
}

export function AuthGateModal({
  open,
  auth,
  actionHint,
  onClose,
  onSuccess,
}: AuthGateModalProps) {
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const isClaimMode = !auth.configured;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const trimmed = passcode.trim();
    if (trimmed.length < 4) {
      setError('Passcode must be at least 4 characters.');
      return;
    }
    if (isClaimMode && trimmed !== confirmPasscode.trim()) {
      setError('Passcodes do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = isClaimMode ? '/api/auth/claim' : '/api/auth/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not verify passcode.');
        return;
      }
      setPasscode('');
      setConfirmPasscode('');
      onSuccess(data.token, true);
    } catch {
      setError('Network error while verifying passcode.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full max-w-md bg-white border border-[#E5E5E0] rounded-xl shadow-lg overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E5E5E0]">
          <div className="flex items-center gap-2.5">
            {isClaimMode ? (
              <ShieldCheck className="w-5 h-5 text-[#C2410C]" strokeWidth={1.75} />
            ) : (
              <Lock className="w-5 h-5 text-[#141413]" strokeWidth={1.75} />
            )}
            <h2 id="auth-modal-title" className="text-base font-semibold text-[#141413]">
              {isClaimMode ? 'Set Owner Passcode' : 'Unlock Owner Access'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 -mr-2 text-stone-500 hover:text-[#141413] rounded-lg focus-visible:outline-2 focus-visible:outline-[#C2410C]"
            aria-label="Close dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <p className="text-sm text-stone-600 leading-relaxed">
            {isClaimMode
              ? 'Protect this shared link so only you can log orders, delete entries, or edit yard stock. Anyone with the link can still view live availability.'
              : actionHint
                ? `Enter your owner passcode to continue (${actionHint}).`
                : 'Enter your owner passcode to log orders, delete entries, or adjust inventory.'}
          </p>

          <div>
            <label htmlFor="owner-passcode" className="block text-xs font-medium text-stone-700 mb-1.5">
              {isClaimMode ? 'Create Passcode (4–64 characters)' : 'Owner Passcode'}
            </label>
            <input
              id="owner-passcode"
              type="password"
              autoFocus
              required
              minLength={4}
              maxLength={64}
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder="Enter passcode"
              className="w-full h-11 px-3.5 text-sm bg-white border border-stone-300 rounded-lg text-[#141413] placeholder:text-stone-400 focus:outline-none focus:border-[#141413]"
            />
          </div>

          {isClaimMode && (
            <div>
              <label htmlFor="confirm-passcode" className="block text-xs font-medium text-stone-700 mb-1.5">
                Confirm Passcode
              </label>
              <input
                id="confirm-passcode"
                type="password"
                required
                minLength={4}
                maxLength={64}
                value={confirmPasscode}
                onChange={(e) => setConfirmPasscode(e.target.value)}
                placeholder="Re-enter passcode"
                className="w-full h-11 px-3.5 text-sm bg-white border border-stone-300 rounded-lg text-[#141413] placeholder:text-stone-400 focus:outline-none focus:border-[#141413]"
              />
            </div>
          )}

          {error && (
            <div className="p-3 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg" role="alert">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="h-11 px-4 text-sm font-medium text-stone-700 bg-stone-100 hover:bg-stone-200 rounded-lg transition-colors whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="h-11 px-5 text-sm font-medium text-white bg-[#141413] hover:bg-stone-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
            >
              {submitting ? 'Verifying...' : isClaimMode ? 'Save & Unlock' : 'Unlock Edits'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
