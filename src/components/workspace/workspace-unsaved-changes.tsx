"use client";

import { useRouter } from "next/navigation";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useState,
} from "react";
import { NexusWorkspaceConfirmDialog } from "@/components/workspace/workspace-confirm-dialog";
import { pageText } from "@/i18n/page-text";
import { useLocale } from "@/i18n/use-locale";

type UnsavedChangesCopy = {
  confirmLabel: string;
  description: string;
  title: string;
};

type UnsavedChangesRegistration = UnsavedChangesCopy & {
  id: string;
};

type PendingNavigation = UnsavedChangesCopy & {
  /** Empty when the follow-up action is not a page change, e.g. signing out. */
  href?: string;
  onProceed?: () => void;
};

/** The parts of the browser's Navigation API used here; TypeScript does not describe it yet. */
type BrowserNavigateEvent = Event & {
  destination: { key: string };
  navigationType: "push" | "reload" | "replace" | "traverse";
};
type BrowserNavigation = EventTarget & {
  traverseTo: (key: string) => { finished: Promise<unknown> };
};

type NexusWorkspaceUnsavedChangesContextValue = {
  navigate: (href: string, onProceed?: () => void) => void;
  proceed: (action: () => void) => void;
  register: (registration: UnsavedChangesRegistration) => void;
  unregister: (id: string) => void;
};

const NexusWorkspaceUnsavedChangesContext =
  createContext<NexusWorkspaceUnsavedChangesContextValue | null>(null);

export function NexusWorkspaceUnsavedChangesProvider({
  children,
}: {
  children: ReactNode;
}) {
  const locale = useLocale();
  const router = useRouter();
  const [registrations, setRegistrations] = useState<
    UnsavedChangesRegistration[]
  >([]);
  const [pendingNavigation, setPendingNavigation] =
    useState<PendingNavigation | null>(null);
  const activeRegistration = registrations.at(-1);

  const register = useCallback((registration: UnsavedChangesRegistration) => {
    setRegistrations((current) => [
      ...current.filter((item) => item.id !== registration.id),
      registration,
    ]);
  }, []);

  const unregister = useCallback((id: string) => {
    setRegistrations((current) =>
      current.filter((registration) => registration.id !== id),
    );
  }, []);

  const navigate = useCallback(
    (href: string, onProceed?: () => void) => {
      const registration = registrations.at(-1);
      if (registration) {
        setPendingNavigation({
          confirmLabel: registration.confirmLabel,
          description: registration.description,
          href,
          onProceed,
          title: registration.title,
        });
        return;
      }

      onProceed?.();
      router.push(href);
    },
    [registrations, router],
  );

  /**
   * Runs an action that leaves the workspace without going through the router (e.g. signing out)
   * after discarding unsaved changes is confirmed.
   */
  const proceed = useCallback(
    (action: () => void) => {
      const registration = registrations.at(-1);
      if (registration) {
        setPendingNavigation({
          confirmLabel: registration.confirmLabel,
          description: registration.description,
          onProceed: action,
          title: registration.title,
        });
        return;
      }

      action();
    },
    [registrations],
  );

  useEffect(() => {
    if (!activeRegistration) return;

    const protectBrowserExit = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };

    window.addEventListener("beforeunload", protectBrowserExit);
    return () => window.removeEventListener("beforeunload", protectBrowserExit);
  }, [activeRegistration]);

  /*
   * Back and Forward inside the app do not fire beforeunload, so they ask here.
   * shortcut: a browser without the Navigation API still leaves without a question.
   */
  useEffect(() => {
    const { navigation } = window as Window & {
      navigation?: BrowserNavigation;
    };
    if (!activeRegistration || !navigation) return;

    const protectHistoryStep = (event: Event) => {
      const { destination, navigationType } = event as BrowserNavigateEvent;
      if (navigationType !== "traverse" || !event.cancelable) return;
      event.preventDefault();
      setPendingNavigation({
        confirmLabel: activeRegistration.confirmLabel,
        description: activeRegistration.description,
        onProceed: () => navigation.traverseTo(destination.key),
        title: activeRegistration.title,
      });
    };

    navigation.addEventListener("navigate", protectHistoryStep);
    return () => navigation.removeEventListener("navigate", protectHistoryStep);
  }, [activeRegistration]);

  const value = useMemo(
    () => ({ navigate, proceed, register, unregister }),
    [navigate, proceed, register, unregister],
  );

  return (
    <NexusWorkspaceUnsavedChangesContext.Provider value={value}>
      {children}
      {pendingNavigation ? (
        <NexusWorkspaceConfirmDialog
          cancelLabel={pageText(locale).common.continueEditing}
          confirmLabel={pendingNavigation.confirmLabel}
          description={pendingNavigation.description}
          onCancel={() => setPendingNavigation(null)}
          onConfirm={() => {
            const target = pendingNavigation;
            setPendingNavigation(null);
            if (target.href === undefined) {
              setRegistrations([]);
              target.onProceed?.();
              return;
            }
            target.onProceed?.();
            router.push(target.href);
          }}
          title={pendingNavigation.title}
          tone="warning"
        />
      ) : null}
    </NexusWorkspaceUnsavedChangesContext.Provider>
  );
}

function useNexusWorkspaceUnsavedChangesContext() {
  const context = useContext(NexusWorkspaceUnsavedChangesContext);
  if (!context) {
    throw new Error(
      "NexusWorkspaceUnsavedChangesProvider is missing from the workspace layout.",
    );
  }
  return context;
}

export function useNexusWorkspaceNavigation() {
  return useNexusWorkspaceUnsavedChangesContext().navigate;
}

export function useNexusWorkspaceProceed() {
  return useNexusWorkspaceUnsavedChangesContext().proceed;
}

export function useNexusWorkspaceUnsavedChanges({
  confirmLabel,
  description,
  isDirty,
  title,
}: UnsavedChangesCopy & { isDirty: boolean }) {
  const id = useId();
  const { register, unregister } = useNexusWorkspaceUnsavedChangesContext();

  useEffect(() => {
    if (!isDirty) {
      unregister(id);
      return;
    }

    register({ confirmLabel, description, id, title });
    return () => unregister(id);
  }, [confirmLabel, description, id, isDirty, register, title, unregister]);
}
