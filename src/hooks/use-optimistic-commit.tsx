"use client";

import * as React from "react";

export interface CommitErrorFeedback {
  title: React.ReactNode;
  description?: React.ReactNode;
  error: unknown;
}

export type CommitErrorAdapter = (feedback: CommitErrorFeedback) => void;

const OptimisticFeedbackContext = React.createContext<
  CommitErrorAdapter | undefined
>(undefined);

export interface OptimisticFeedbackProviderProps {
  /** App-level adapter invoked when an optimistic commit rejects and no local onError handles it. */
  onError: CommitErrorAdapter;
  children: React.ReactNode;
}

export function OptimisticFeedbackProvider({
  onError,
  children,
}: OptimisticFeedbackProviderProps) {
  return (
    <OptimisticFeedbackContext.Provider value={onError}>
      {children}
    </OptimisticFeedbackContext.Provider>
  );
}

export function useOptimisticFeedback(): CommitErrorAdapter | undefined {
  return React.useContext(OptimisticFeedbackContext);
}

export interface UseOptimisticCommitOptions<T> {
  /** Committed source-of-truth value. */
  value: T;
  /** Async commit handler; rejecting automatically reverts optimisticValue to value. */
  onCommit?: (next: T) => void | Promise<void>;
  /** Called after onCommit resolves (useful for updating uncontrolled state or notifying parents). */
  onCommitted?: (next: T) => void;
  /** Local error handler. Overrides the OptimisticFeedbackProvider adapter when provided. */
  onError?: (error: Error, revertedValue: T) => void;
  /** Title forwarded to the OptimisticFeedbackProvider adapter on rejection. */
  errorTitle?: React.ReactNode;
  /** Optional description forwarded to the OptimisticFeedbackProvider adapter on rejection. */
  errorDescription?: React.ReactNode;
  /** Ignore overlapping commits while one is already in flight. */
  singleFlight?: boolean;
}

export interface UseOptimisticCommitReturn<T> {
  /** Optimistic value during an in-flight commit, otherwise the committed value. */
  optimisticValue: T;
  /** True while an async commit is in flight. */
  pending: boolean;
  /** Trigger an optimistic commit inside a React transition. */
  commit: (next: T) => void;
  /** Async commit runner for callers already inside a transition. */
  runCommit: (next: T) => Promise<boolean>;
}

const useIsomorphicLayoutEffect =
  typeof window === "undefined" ? React.useEffect : React.useLayoutEffect;

export function useOptimisticCommit<T>({
  value,
  onCommit,
  onCommitted,
  onError,
  errorTitle = "Couldn't save that",
  errorDescription,
  singleFlight = false,
}: UseOptimisticCommitOptions<T>): UseOptimisticCommitReturn<T> {
  const feedbackAdapter = React.useContext(OptimisticFeedbackContext);
  const [pending, setPending] = React.useState(false);
  const inFlightCountRef = React.useRef(0);
  const latestValueRef = React.useRef(value);

  useIsomorphicLayoutEffect(() => {
    latestValueRef.current = value;
  }, [value]);

  const [optimisticValue, setOptimisticValue] = React.useOptimistic(
    value,
    (_prev: T, next: T) => next,
  );

  const reportError = React.useCallback(
    (normalized: Error) => {
      if (onError) {
        onError(normalized, latestValueRef.current);
      } else {
        feedbackAdapter?.({
          title: errorTitle,
          description: errorDescription,
          error: normalized,
        });
      }
    },
    [onError, feedbackAdapter, errorTitle, errorDescription],
  );

  const runCommit = React.useCallback(
    async (next: T): Promise<boolean> => {
      if (singleFlight && inFlightCountRef.current > 0) return false;

      if (!onCommit) {
        onCommitted?.(next);

        return true;
      }

      inFlightCountRef.current += 1;
      setPending(true);
      setOptimisticValue(next);

      try {
        await onCommit(next);
        onCommitted?.(next);

        return true;
      } catch (error) {
        reportError(error instanceof Error ? error : new Error(String(error)));

        return false;
      } finally {
        inFlightCountRef.current -= 1;

        if (inFlightCountRef.current === 0) setPending(false);
      }
    },
    [singleFlight, onCommit, onCommitted, reportError, setOptimisticValue],
  );

  const commit = React.useCallback(
    (next: T) => {
      React.startTransition(async () => {
        await runCommit(next);
      });
    },
    [runCommit],
  );

  return { optimisticValue, pending, commit, runCommit };
}
