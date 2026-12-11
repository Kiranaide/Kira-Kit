import * as React from "react";
import { useDocumentVisible } from "@/hooks/use-visibility-pause";

export interface MenuActionContext {
  signal: AbortSignal;
}

export interface MenuActionItem {
  type: "action";
  id: string;
  label: string;
  icon?: React.ReactNode;
  shortcut?: string;
  variant?: "default" | "destructive";
  disabled?: boolean;
  disabledReason?: string;
  onSelect: (context: MenuActionContext) => void | Promise<void>;
  /** @default true */
  closeOnSuccess?: boolean;
  successMessage?: string;
  errorMessage?: string;
}

export interface MenuLinkData {
  type: "link";
  id: string;
  label: string;
  href: string;
  icon?: React.ReactNode;
  shortcut?: string;
  target?: string;
  rel?: string;
}

export interface MenuCheckboxData {
  type: "checkbox";
  id: string;
  label: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  disabledReason?: string;
  icon?: React.ReactNode;
}

export interface MenuRadioOption {
  value: string;
  label: string;
  disabled?: boolean;
  disabledReason?: string;
}

export interface MenuRadioData {
  type: "radio";
  id: string;
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  options: readonly MenuRadioOption[];
}

export type MenuSeparatorData = { type: "separator"; id: string };

export type MenuGroupData = {
  type: "group";
  id: string;
  label: string;
  items: readonly MenuItemData[];
};

export type MenuSubmenuData = {
  type: "submenu";
  id: string;
  label: string;
  icon?: React.ReactNode;
  disabled?: boolean;
  disabledReason?: string;
  searchable?: boolean;
  items: readonly MenuItemData[];
};

export type MenuItemData =
  | MenuActionItem
  | MenuLinkData
  | MenuCheckboxData
  | MenuRadioData
  | MenuSeparatorData
  | MenuGroupData
  | MenuSubmenuData;

export type MenuActionState = "idle" | "pending" | "success" | "error";

export interface UseMenuActionOptions {
  /** Changing this invalidates any in-flight operation (opening session). */
  sessionKey: unknown;
  onSuccess?: (item: MenuActionItem) => void;
  onError?: (cause: unknown, item: MenuActionItem) => void;
}

export interface UseMenuActionResult {
  state: MenuActionState;
  activeId: string | null;
  message: string;
  /** Pending AND document visible: gates the spinner animation only. */
  animatePending: boolean;
  run: (item: MenuActionItem) => Promise<void>;
  reset: () => void;
}

/**
 * Bounded async action model for dropdown and menubar: single-flight ref lock,
 * per-invocation AbortController aborted on close/switch/session change, and a
 * generation guard preventing late results from updating a newer session.
 */
const useIsomorphicLayoutEffect =
  typeof window === "undefined" ? React.useEffect : React.useLayoutEffect;

export function useMenuAction({
  sessionKey,
  onSuccess,
  onError,
}: UseMenuActionOptions): UseMenuActionResult {
  const [state, setState] = React.useState<MenuActionState>("idle");
  const [activeId, setActiveId] = React.useState<string | null>(null);
  const [message, setMessage] = React.useState("");
  const documentVisible = useDocumentVisible();

  const operation = React.useRef<{
    generation: number;
    locked: boolean;
    controller: AbortController | null;
  }>({
    generation: 0,
    locked: false,
    controller: null,
  });

  const [previousSession, setPreviousSession] = React.useState(
    () => sessionKey,
  );

  if (!Object.is(previousSession, sessionKey)) {
    setPreviousSession(() => sessionKey);
    setState("idle");
    setActiveId(null);
    setMessage("");
  }

  const reset = React.useCallback(() => {
    const request = operation.current;
    request.generation += 1;
    request.locked = false;
    request.controller?.abort();
    request.controller = null;
    setState("idle");
    setActiveId(null);
    setMessage("");
  }, []);

  useIsomorphicLayoutEffect(() => {
    const request = operation.current;

    return () => {
      request.generation += 1;
      request.locked = false;
      request.controller?.abort();
      request.controller = null;
    };
  }, [sessionKey]);

  const run = React.useCallback(
    async (item: MenuActionItem): Promise<void> =>
      executeMenuAction(
        { operation, setState, setActiveId, setMessage, onSuccess, onError },
        item,
      ),
    [onSuccess, onError],
  );

  return {
    state,
    activeId,
    message,
    animatePending: state === "pending" && documentVisible,
    run,
    reset,
  };
}

interface ExecuteMenuActionContext {
  operation: React.RefObject<{
    generation: number;
    locked: boolean;
    controller: AbortController | null;
  }>;
  setState: React.Dispatch<React.SetStateAction<MenuActionState>>;
  setActiveId: React.Dispatch<React.SetStateAction<string | null>>;
  setMessage: React.Dispatch<React.SetStateAction<string>>;
  onSuccess: ((item: MenuActionItem) => void) | undefined;
  onError: ((cause: unknown, item: MenuActionItem) => void) | undefined;
}

function releaseMenuRequest(
  request: ExecuteMenuActionContext["operation"]["current"],
) {
  request.locked = false;
  request.controller = null;
}

async function executeMenuAction(
  {
    operation,
    setState,
    setActiveId,
    setMessage,
    onSuccess,
    onError,
  }: ExecuteMenuActionContext,
  item: MenuActionItem,
): Promise<void> {
  const request = operation.current;

  if (request.locked || item.disabled) return;

  const generation = ++request.generation;
  request.locked = true;
  const controller = new AbortController();
  request.controller = controller;

  setState("pending");
  setActiveId(item.id);
  setMessage(`Running ${item.label}…`);

  try {
    await item.onSelect({ signal: controller.signal });
  } catch (error) {
    if (request.generation !== generation) return;
    releaseMenuRequest(request);
    setState("error");
    setActiveId(item.id);
    setMessage(
      item.errorMessage ?? `Could not complete ${item.label}. Try again.`,
    );
    onError?.(error, item);

    return;
  }

  if (request.generation !== generation) return;
  releaseMenuRequest(request);
  setState("success");
  setActiveId(null);
  setMessage(item.successMessage ?? `${item.label} completed.`);
  onSuccess?.(item);
}
