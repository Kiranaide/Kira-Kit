"use client";

import * as React from "react";
import {
  IconArrowLeft,
  IconCheck,
  IconChevronRight,
  IconAlertCircle,
  IconSearch,
  IconX,
} from "@tabler/icons-react";
import { cva, type VariantProps } from "class-variance-authority";
import { Command as CmdkCommand } from "cmdk";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogOverlay,
  DialogPopup,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
  dialogContentVariants,
  type DialogPopupProps,
  type DialogPortalProps,
  type DialogRootActions,
  type DialogRootProps,
} from "@/components/ui/dialog";
import { Kbd } from "@/components/ui/kbd";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { resolveComponentDefaults } from "@/lib/component-utils";

const commandVariants = cva(
  "group/command flex min-h-0 min-w-0 w-full flex-col overflow-hidden rounded-lg bg-background text-foreground",
  {
    variants: {
      variant: {
        default: "border border-border",
        minimal: "border-0 shadow-none",
        bordered: "border-2 border-border",
      },
      size: {
        sm: "max-h-64",
        default: "max-h-96",
        lg: "max-h-128",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

const commandItemVariants = cva(
  "group/command-item relative flex min-h-11 min-w-0 cursor-default select-none items-center gap-3 rounded-md px-3 py-2 text-sm leading-5 outline-none touch-manipulation sm:min-h-9 motion-safe:transition-colors motion-safe:duration-150 group-data-[navigation=keyboard]/command:transition-none data-[disabled=true]:pointer-events-none data-[disabled=true]:opacity-50 focus-visible:ring-[3px] focus-visible:ring-ring [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "hover:bg-accent hover:text-accent-foreground active:bg-accent group-data-[navigation=keyboard]/command:data-[selected=true]:bg-accent group-data-[navigation=keyboard]/command:data-[selected=true]:text-accent-foreground",
        minimal:
          "hover:bg-muted/50 active:bg-muted group-data-[navigation=keyboard]/command:data-[selected=true]:bg-muted group-data-[navigation=keyboard]/command:data-[selected=true]:text-foreground",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

const commandShortcutVariants = cva("ml-auto shrink-0 text-xs tabular-nums", {
  variants: {
    variant: {
      default: "text-muted-foreground",
      subtle: "text-muted-foreground/70",
    },
  },
  defaultVariants: { variant: "default" },
});

interface CommandProps
  extends
    React.ComponentPropsWithoutRef<typeof CmdkCommand>,
    VariantProps<typeof commandVariants> {}

type CommandInputProps = React.ComponentPropsWithoutRef<
  typeof CmdkCommand.Input
>;

type CommandListProps = React.ComponentPropsWithoutRef<typeof CmdkCommand.List>;

type CommandEmptyProps = React.ComponentPropsWithoutRef<
  typeof CmdkCommand.Empty
>;

type CommandGroupProps = React.ComponentPropsWithoutRef<
  typeof CmdkCommand.Group
>;

type CommandSeparatorProps = React.ComponentPropsWithoutRef<
  typeof CmdkCommand.Separator
>;

type CommandLoadingProps = React.ComponentPropsWithoutRef<
  typeof CmdkCommand.Loading
>;

interface CommandItemProps
  extends
    React.ComponentPropsWithoutRef<typeof CmdkCommand.Item>,
    VariantProps<typeof commandItemVariants> {}

interface CommandShortcutProps
  extends
    React.ComponentPropsWithoutRef<"span">,
    VariantProps<typeof commandShortcutVariants> {}

const Command = React.forwardRef<HTMLDivElement, CommandProps>(
  (
    {
      className,
      variant,
      size,
      label = "Command menu",
      onKeyDownCapture,
      onPointerMoveCapture,
      onPointerDownCapture,
      ...props
    },
    ref,
  ) => {
    const [navigation, setNavigation] = React.useState<"pointer" | "keyboard">(
      "pointer",
    );

    const handleKeyDown: React.KeyboardEventHandler<HTMLDivElement> = (
      event,
    ) => {
      onKeyDownCapture?.(event);

      if (event.defaultPrevented || event.nativeEvent.isComposing) return;

      const navigationKey = [
        "ArrowUp",
        "ArrowDown",
        "Home",
        "End",
        "Enter",
      ].includes(event.key);

      const vimKey =
        props.vimBindings !== false &&
        event.ctrlKey &&
        ["j", "k", "n", "p"].includes(event.key.toLowerCase());

      if (navigationKey || vimKey) setNavigation("keyboard");
    };

    const handlePointerMove: React.PointerEventHandler<HTMLDivElement> = (
      event,
    ) => {
      onPointerMoveCapture?.(event);

      if (
        !event.defaultPrevented &&
        !props.disablePointerSelection &&
        event.pointerType !== "touch"
      )
        setNavigation("pointer");
    };

    const handlePointerDown: React.PointerEventHandler<HTMLDivElement> = (
      event,
    ) => {
      onPointerDownCapture?.(event);

      if (!event.defaultPrevented) setNavigation("pointer");
    };

    return (
      <CmdkCommand
        {...props}
        ref={ref}
        data-slot="command"
        data-navigation={navigation}
        label={label}
        onKeyDownCapture={handleKeyDown}
        onPointerMoveCapture={handlePointerMove}
        onPointerDownCapture={handlePointerDown}
        className={cn(commandVariants({ variant, size }), className)}
      />
    );
  },
);

Command.displayName = "Command";

const CommandInput = React.forwardRef<HTMLInputElement, CommandInputProps>(
  ({ className, ...props }, ref) => (
    <div
      data-slot="command-input-wrapper"
      className="m-2 flex min-h-11 shrink-0 items-center gap-3 rounded-md border border-input bg-background px-3 motion-safe:transition-[border-color,box-shadow] motion-safe:duration-150 focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring"
      cmdk-input-wrapper=""
    >
      <IconSearch
        aria-hidden="true"
        className="size-4 shrink-0 text-muted-foreground"
      />
      <CmdkCommand.Input
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="none"
        spellCheck={false}
        enterKeyHint="go"
        {...props}
        ref={ref}
        data-slot="command-input"
        className={cn(
          "min-h-11 min-w-0 w-full rounded-[inherit] bg-transparent py-2.5 text-base outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
          className,
        )}
      />
    </div>
  ),
);

CommandInput.displayName = "CommandInput";

const CommandList = React.forwardRef<HTMLDivElement, CommandListProps>(
  ({ className, label = "Commands", ...props }, ref) => (
    <CmdkCommand.List
      {...props}
      ref={ref}
      data-slot="command-list"
      label={label}
      className={cn(
        "min-h-0 max-h-72 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain scroll-py-2 p-1",
        className,
      )}
    />
  ),
);

CommandList.displayName = "CommandList";

const CommandEmpty = React.forwardRef<HTMLDivElement, CommandEmptyProps>(
  ({ className, ...props }, ref) => (
    <CmdkCommand.Empty
      {...props}
      ref={ref}
      data-slot="command-empty"
      className={cn(
        "px-4 py-8 text-center text-sm leading-6 text-muted-foreground motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-150",
        className,
      )}
    />
  ),
);

CommandEmpty.displayName = "CommandEmpty";

const CommandGroup = React.forwardRef<HTMLDivElement, CommandGroupProps>(
  ({ className, ...props }, ref) => (
    <CmdkCommand.Group
      {...props}
      ref={ref}
      data-slot="command-group"
      className={cn(
        "min-w-0 p-1 text-foreground **:[[cmdk-group-heading]]:px-3 **:[[cmdk-group-heading]]:py-2 **:[[cmdk-group-heading]]:text-xs **:[[cmdk-group-heading]]:font-medium **:[[cmdk-group-heading]]:text-muted-foreground",
        className,
      )}
    />
  ),
);

CommandGroup.displayName = "CommandGroup";

const CommandSeparator = React.forwardRef<
  HTMLDivElement,
  CommandSeparatorProps
>(({ className, ...props }, ref) => (
  <CmdkCommand.Separator
    {...props}
    ref={ref}
    data-slot="command-separator"
    className={cn("my-1 h-px bg-border", className)}
  />
));

CommandSeparator.displayName = "CommandSeparator";

const CommandItem = React.forwardRef<HTMLDivElement, CommandItemProps>(
  ({ className, variant, ...props }, ref) => (
    <CmdkCommand.Item
      {...props}
      ref={ref}
      data-slot="command-item"
      className={cn(commandItemVariants({ variant }), className)}
    />
  ),
);

CommandItem.displayName = "CommandItem";

function CommandShortcut({
  className,
  variant,
  ...props
}: CommandShortcutProps) {
  return (
    <span
      {...props}
      data-slot="command-shortcut"
      cmdk-shortcut=""
      className={cn(commandShortcutVariants({ variant }), className)}
    />
  );
}

const CommandLoading = React.forwardRef<HTMLDivElement, CommandLoadingProps>(
  (
    {
      className,
      label = "Loading commands",
      children = "Loading commands…",
      ...props
    },
    ref,
  ) => (
    <CmdkCommand.Loading
      {...props}
      ref={ref}
      data-slot="command-loading"
      label={label}
      className={cn(
        "flex items-center gap-3 px-4 py-6 text-sm text-muted-foreground motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-150",
        className,
      )}
    >
      <CommandBusyIndicator data-slot="command-loading-indicator" />
      {children}
    </CmdkCommand.Loading>
  ),
);

CommandLoading.displayName = "CommandLoading";

function CommandBusyIndicator({
  className,
  style,
  ...props
}: React.ComponentPropsWithoutRef<"span">) {
  const ref = React.useRef<HTMLSpanElement>(null);

  React.useEffect(() => {
    const indicator = ref.current;

    if (!indicator) return;
    let onScreen = typeof IntersectionObserver === "undefined";

    const update = () => {
      indicator.style.animationPlayState =
        onScreen && document.visibilityState === "visible"
          ? "running"
          : "paused";
    };

    const observer =
      typeof IntersectionObserver === "undefined"
        ? null
        : new IntersectionObserver(([entry]) => {
            if (!entry) return;
            onScreen = entry.isIntersecting;
            update();
          });

    observer?.observe(indicator);
    update();
    document.addEventListener("visibilitychange", update);

    return () => {
      observer?.disconnect();
      document.removeEventListener("visibilitychange", update);
    };
  }, []);

  return (
    <span
      {...props}
      ref={ref}
      aria-hidden="true"
      className={cn(
        "size-4 shrink-0 rounded-full border-2 border-muted border-t-foreground motion-safe:animate-spin",
        className,
      )}
      style={{ animationPlayState: "paused", ...style }}
    />
  );
}

interface CommandDialogProps extends Omit<DialogRootProps, "children"> {
  title?: React.ReactNode;
  description?: React.ReactNode;
  trigger?: React.ReactElement;
  triggerRef?: React.Ref<HTMLButtonElement>;
  children: React.ReactNode;
  className?: string;
  showCloseButton?: boolean;
  contentProps?: Omit<DialogPopupProps, "children" | "className"> & {
    className?: string;
  };
  portalProps?: Omit<DialogPortalProps, "children">;
}

// SAFETY: Immutable fallback tokens preserve the component's public default values.
const COMMAND_DIALOG_DEFAULTS = {
  title: "Commands",
  description:
    "Search for an action. Use arrow keys to choose and Enter to run.",
  showCloseButton: true,
  modal: true,
} as const;

function CommandDialog(input: CommandDialogProps) {
  const {
    title,
    description,
    trigger,
    triggerRef,
    children,
    className,
    showCloseButton,
    contentProps,
    portalProps,
    modal,
    ...props
  } = resolveComponentDefaults(input, COMMAND_DIALOG_DEFAULTS);

  const reducedMotion = useReducedMotion();
  const { className: popupClassName, ...popupProps } = contentProps ?? {};

  return (
    <Dialog {...props} modal={modal}>
      {trigger && <DialogTrigger ref={triggerRef} render={trigger} />}
      <DialogPortal {...portalProps}>
        {modal === true && (
          <DialogOverlay
            className={cn(
              "backdrop-blur-none ease-[cubic-bezier(0.23,1,0.32,1)] data-ending-style:duration-150",
              reducedMotion &&
                "transition-none data-starting-style:opacity-100 data-ending-style:opacity-100",
            )}
          />
        )}
        <div
          data-slot="command-dialog-viewport"
          className="pointer-events-none fixed inset-0 z-50 flex items-start justify-center px-4 py-8 sm:pt-24"
        >
          <DialogPopup
            {...popupProps}
            data-slot="command-dialog"
            className={cn(
              dialogContentVariants(),
              "max-h-[calc(100dvh-4rem)] overflow-hidden p-0 transition-[opacity,scale] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] data-starting-style:scale-97 data-starting-style:opacity-0 data-ending-style:scale-97 data-ending-style:opacity-0 data-ending-style:duration-150 motion-reduce:transition-none motion-reduce:data-starting-style:scale-100 motion-reduce:data-starting-style:opacity-100 motion-reduce:data-ending-style:scale-100 motion-reduce:data-ending-style:opacity-100 *:data-[slot=command]:rounded-none *:data-[slot=command]:border-0",
              reducedMotion &&
                "transition-none data-starting-style:scale-100 data-starting-style:opacity-100 data-ending-style:scale-100 data-ending-style:opacity-100",
              showCloseButton &&
                "[&:not(:has([data-slot=command-breadcrumb]))]:**:data-[slot=command-input-wrapper]:pe-12 has-data-[slot=command-breadcrumb]:**:data-[slot=command-breadcrumb]:pe-12",
              className,
              popupClassName,
            )}
          >
            <DialogTitle className="sr-only">{title}</DialogTitle>
            {description != null && (
              <DialogDescription className="sr-only">
                {description}
              </DialogDescription>
            )}
            {children}
            {showCloseButton && (
              <DialogClose
                aria-label="Close commands"
                className="absolute inset-e-3.5 top-3.5 flex size-8 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring"
              >
                <IconX aria-hidden="true" className="size-4" />
              </DialogClose>
            )}
          </DialogPopup>
        </div>
      </DialogPortal>
    </Dialog>
  );
}

interface CommandActionBase {
  /** Stable and unique across this action tree. Also used as cmdk's item value. */
  id: string;
  label: string;
  description?: string;
  icon?: React.ReactNode;
  group?: string;
  keywords?: readonly string[];
  /** Display hint; this component does not register per-action shortcuts. */
  shortcut?: string;
  disabled?: boolean;
  disabledReason?: string;
}

interface CommandLeafAction extends CommandActionBase {
  kind?: "action";
  onSelect: (context: KiraCommandActionContext) => void | Promise<void>;
  successMessage?: string;
}

interface CommandPageAction extends CommandActionBase {
  kind: "page";
  actions: readonly KiraCommandAction[];
}

type KiraCommandAction = CommandLeafAction | CommandPageAction;

interface KiraCommandActionContext {
  signal: AbortSignal;
  search: string;
}

type CommandExecution =
  | { status: "idle" }
  | { status: "pending"; action: CommandLeafAction }
  | { status: "error"; action: CommandLeafAction; message: string }
  | { status: "success" | "cancelled"; message: string };

const CommandSessionContext = React.createContext(true);

interface KiraCommandProps extends Omit<CommandProps, "children"> {
  actions: readonly KiraCommandAction[];
  placeholder?: string;
  search?: string;
  defaultSearch?: string;
  onSearchChange?: (search: string) => void;
  loading?: boolean;
  loadingLabel?: string;
  loadError?: string;
  onRetryLoad?: () => void;
  emptyMessage?: React.ReactNode;
  onActionComplete?: (action: KiraCommandAction) => void;
  inputProps?: Omit<
    CommandInputProps,
    "value" | "defaultValue" | "onValueChange" | "readOnly" | "placeholder"
  >;
  listProps?: Omit<CommandListProps, "children">;
}

function findCommandAction(
  actions: readonly KiraCommandAction[],
  id: string,
): KiraCommandAction | undefined {
  for (const action of actions) {
    if (action.id === id) return action;

    if (action.kind === "page") {
      const nested = findCommandAction(action.actions, id);

      if (nested) return nested;
    }
  }

  return undefined;
}

function KiraCommand({
  actions,
  placeholder = "Search actions…",
  search,
  defaultSearch = "",
  onSearchChange,
  loading = false,
  loadingLabel = "Loading commands…",
  loadError,
  onRetryLoad,
  emptyMessage = "No matching actions. Try another search.",
  onActionComplete,
  inputProps,
  listProps,
  label = "Command menu",
  onKeyDown,
  ...props
}: KiraCommandProps) {
  const inputRef = React.useRef<HTMLInputElement>(null);

  const { exec, pageActions, trail, selectAction, goBack, handleKeyDown } =
    useCommandController({
      actions,
      inputRef,
      search,
      defaultSearch,
      onSearchChange,
      loading,
      loadError,
      onActionComplete,
      onKeyDown,
    });

  return (
    <Command
      {...props}
      label={
        trail.length ? `${label}: ${trail[trail.length - 1].label}` : label
      }
      onKeyDown={handleKeyDown}
    >
      {trail.length > 0 && (
        <CommandBreadcrumb
          trail={trail}
          pending={exec.pending}
          onBack={goBack}
        />
      )}
      <CommandInput
        {...inputProps}
        ref={inputRef}
        value={exec.query}
        onValueChange={exec.setQuery}
        readOnly={exec.pending}
        placeholder={placeholder}
      />
      <CommandResults
        commandId={exec.id}
        trail={trail}
        pageActions={pageActions}
        listProps={listProps}
        loading={loading}
        loadingLabel={loadingLabel}
        loadError={loadError}
        onRetryLoad={onRetryLoad}
        emptyMessage={emptyMessage}
        pending={exec.pending}
        onSelect={selectAction}
      />
      <CommandFooter
        actions={actions}
        execution={exec.execution}
        pending={exec.pending}
        onCancel={exec.cancelAction}
        onRetry={(action) => void exec.runAction(action)}
      />
    </Command>
  );
}

interface KiraCommandDialogProps extends Omit<
  CommandDialogProps,
  "children" | "triggerRef" | "actionsRef"
> {
  actions: readonly KiraCommandAction[];
  /** Opt-in Cmd/Ctrl+K. Enable on only one active palette in an application. */
  shortcut?: boolean;
  closeOnSelect?: boolean;
  commandProps?: Omit<KiraCommandProps, "actions" | "onActionComplete">;
  onActionComplete?: (action: KiraCommandAction) => void;
}

function CommandDialogDefaultTrigger({
  shortcut,
  ...props
}: React.ComponentProps<typeof Button> & { shortcut: boolean }) {
  return (
    <Button
      variant="outline"
      aria-keyshortcuts={shortcut ? "Control+K Meta+K" : undefined}
      {...props}
    >
      <IconSearch aria-hidden="true" className="size-4" />
      Search commands
      {shortcut && <Kbd keys="mod+k" size="sm" />}
    </Button>
  );
}

function KiraCommandDialog({
  actions,
  shortcut = false,
  closeOnSelect = false,
  commandProps,
  onActionComplete,
  trigger,
  open,
  defaultOpen = false,
  onOpenChange,
  onOpenChangeComplete,
  ...props
}: KiraCommandDialogProps) {
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const dialogActions = React.useRef<DialogRootActions | null>(null);
  const [localOpen, setLocalOpen] = React.useState(defaultOpen);
  const isOpen = open ?? localOpen;
  const [previousOpen, setPreviousOpen] = React.useState(isOpen);
  const [session, setSession] = React.useState({ mounted: isOpen, key: 0 });

  if (isOpen !== previousOpen) {
    setPreviousOpen(isOpen);

    if (isOpen) setSession({ mounted: true, key: session.key + 1 });
  }

  useCommandDialogShortcut(shortcut, isOpen, triggerRef, dialogActions);

  const handleOpenChange: NonNullable<CommandDialogProps["onOpenChange"]> = (
    next,
    details,
  ) => {
    onOpenChange?.(next, details);

    if (!details.isCanceled && open === undefined) setLocalOpen(next);
  };

  return (
    <CommandDialog
      {...props}
      open={isOpen}
      onOpenChange={handleOpenChange}
      onOpenChangeComplete={(next) => {
        onOpenChangeComplete?.(next);

        if (!next && !isOpen)
          setSession((current) => ({ ...current, mounted: false }));
      }}
      actionsRef={dialogActions}
      triggerRef={triggerRef}
      trigger={trigger ?? <CommandDialogDefaultTrigger shortcut={shortcut} />}
    >
      {session.mounted && (
        <CommandSessionContext.Provider key={session.key} value={isOpen}>
          <KiraCommand
            vimBindings={shortcut ? false : undefined}
            {...commandProps}
            actions={actions}
            onActionComplete={(action) => {
              onActionComplete?.(action);

              if (closeOnSelect) dialogActions.current?.close();
            }}
          />
        </CommandSessionContext.Provider>
      )}
    </CommandDialog>
  );
}

export {
  KiraCommand,
  KiraCommandDialog,
  Command,
  CommandDialog,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandShortcut,
  CommandSeparator,
  CommandLoading,
  commandVariants,
  commandItemVariants,
  commandShortcutVariants,
};

export type {
  KiraCommandAction,
  KiraCommandActionContext,
  KiraCommandProps,
  KiraCommandDialogProps,
  CommandProps,
  CommandDialogProps,
  CommandInputProps,
  CommandListProps,
  CommandEmptyProps,
  CommandGroupProps,
  CommandItemProps,
  CommandShortcutProps,
  CommandSeparatorProps,
  CommandLoadingProps,
};

function resolveCommandTrail(
  actions: readonly KiraCommandAction[],
  path: readonly string[],
) {
  let pageActions = actions;
  const trail: CommandPageAction[] = [];

  for (const pageId of path) {
    const page = pageActions.find((action) => action.id === pageId);

    if (!page || page.kind !== "page") break;
    trail.push(page);
    pageActions = page.actions;
  }

  return { pageActions, trail };
}

function isCommandBlocked(
  action: KiraCommandAction,
  sessionOpen: boolean,
  blocked: boolean,
  loading: boolean,
  loadError: string | undefined,
) {
  return (
    !sessionOpen ||
    blocked ||
    loading ||
    loadError ||
    action.disabled ||
    action.disabledReason
  );
}

function formatCommandError(message: string, label: string) {
  return message || `${label} could not finish. Try again.`;
}

async function executeCommandAction({
  action,
  sessionOpen,
  activeRequestRef,
  loading,
  loadError,
  query,
  setExecution,
  onActionComplete,
}: {
  action: CommandLeafAction;
  sessionOpen: boolean;
  activeRequestRef: React.RefObject<AbortController | null>;
  loading: boolean;
  loadError: string | undefined;
  query: string;
  setExecution: React.Dispatch<React.SetStateAction<CommandExecution>>;
  onActionComplete: ((action: KiraCommandAction) => void) | undefined;
}) {
  if (
    isCommandBlocked(
      action,
      sessionOpen,
      Boolean(activeRequestRef.current),
      loading,
      loadError,
    )
  )
    return;

  const request = new AbortController();
  activeRequestRef.current = request;
  setExecution({ status: "pending", action });

  try {
    await action.onSelect({ signal: request.signal, search: query });
  } catch (error) {
    if (request.signal.aborted || activeRequestRef.current !== request) return;
    activeRequestRef.current = null;
    setExecution({
      status: "error",
      action,
      message: formatCommandError(
        error instanceof Error ? error.message : "",
        action.label,
      ),
    });

    return;
  }

  if (request.signal.aborted || activeRequestRef.current !== request) return;
  activeRequestRef.current = null;
  setExecution({
    status: "success",
    message: action.successMessage ?? `${action.label} completed.`,
  });
  onActionComplete?.(action);
}

function useCommandExecution({
  inputRef,
  search,
  defaultSearch,
  onSearchChange,
  loading,
  loadError,
  onActionComplete,
}: {
  inputRef: React.RefObject<HTMLInputElement | null>;
  search: string | undefined;
  defaultSearch: string;
  onSearchChange: ((search: string) => void) | undefined;
  loading: boolean;
  loadError: string | undefined;
  onActionComplete: ((action: KiraCommandAction) => void) | undefined;
}) {
  const sessionOpen = React.useContext(CommandSessionContext);
  const id = React.useId();
  const activeRequestRef = React.useRef<AbortController | null>(null);
  const [localSearch, setLocalSearch] = React.useState(defaultSearch);

  const [execution, setExecution] = React.useState<CommandExecution>({
    status: "idle",
  });

  const query = search ?? localSearch;
  const pending = execution.status === "pending";

  React.useEffect(() => {
    if (!sessionOpen) {
      activeRequestRef.current?.abort();
      activeRequestRef.current = null;
    }

    return () => {
      activeRequestRef.current?.abort();
      activeRequestRef.current = null;
    };
  }, [sessionOpen]);

  const setQuery = (next: string) => {
    if (search === undefined) setLocalSearch(next);
    onSearchChange?.(next);

    if (!pending) setExecution({ status: "idle" });
  };

  const cancelAction = () => {
    const request = activeRequestRef.current;

    if (!request) return;
    request.abort();
    activeRequestRef.current = null;
    setExecution({
      status: "cancelled",
      message: "Cancellation requested. Completed work is not undone.",
    });
    inputRef.current?.focus();
  };

  const runAction = (action: CommandLeafAction) =>
    executeCommandAction({
      action,
      sessionOpen,
      activeRequestRef,
      loading,
      loadError,
      query,
      setExecution,
      onActionComplete,
    });

  return {
    sessionOpen,
    id,
    setLocalSearch,
    execution,
    query,
    pending,
    setQuery,
    cancelAction,
    runAction,
  };
}

type CommandControllerOptions = {
  actions: readonly KiraCommandAction[];
  inputRef: React.RefObject<HTMLInputElement | null>;
  search: string | undefined;
  defaultSearch: string;
  onSearchChange: ((search: string) => void) | undefined;
  loading: boolean;
  loadError: string | undefined;
  onActionComplete: ((action: KiraCommandAction) => void) | undefined;
  onKeyDown: KiraCommandProps["onKeyDown"];
};

function useCommandController({
  actions,
  inputRef,
  search,
  defaultSearch,
  onSearchChange,
  loading,
  loadError,
  onActionComplete,
  onKeyDown,
}: CommandControllerOptions) {
  const exec = useCommandExecution({
    inputRef,
    search,
    defaultSearch,
    onSearchChange,
    loading,
    loadError,
    onActionComplete,
  });

  const [path, setPath] = React.useState<string[]>([]);
  const { pageActions, trail } = resolveCommandTrail(actions, path);

  if (trail.length !== path.length) {
    setPath(trail.map((page) => page.id));

    if (search === undefined) exec.setLocalSearch("");
  }

  const selectAction = (action: KiraCommandAction) => {
    if (
      isCommandBlocked(
        action,
        exec.sessionOpen,
        exec.pending,
        loading,
        loadError,
      )
    )
      return;

    if (action.kind === "page") {
      setPath([...trail.map((page) => page.id), action.id]);
      exec.setQuery("");
      inputRef.current?.focus();
    } else {
      void exec.runAction(action);
    }
  };

  const goBack = () => {
    if (exec.pending) return;
    setPath(trail.slice(0, -1).map((page) => page.id));
    exec.setQuery("");
    inputRef.current?.focus();
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(event);

    if (event.defaultPrevented || event.nativeEvent.isComposing) return;

    if (
      !handleCommandNavigationKey({
        event,
        pending: exec.pending,
        query: exec.query,
        trailLength: trail.length,
        cancelAction: exec.cancelAction,
        setQuery: exec.setQuery,
        goBack,
      })
    )
      return;

    event.preventDefault();
    event.stopPropagation();
  };

  return { exec, pageActions, trail, selectAction, goBack, handleKeyDown };
}

function handleCommandNavigationKey({
  event,
  pending,
  query,
  trailLength,
  cancelAction,
  setQuery,
  goBack,
}: {
  event: React.KeyboardEvent<HTMLDivElement>;
  pending: boolean;
  query: string;
  trailLength: number;
  cancelAction: () => void;
  setQuery: (query: string) => void;
  goBack: () => void;
}) {
  if (event.key === "Escape") {
    if (pending) cancelAction();
    else if (query) setQuery("");
    else if (trailLength) goBack();
    else return false;

    return true;
  }

  if (event.key === "Backspace" && !query && trailLength && !pending) {
    goBack();

    return true;
  }

  return false;
}

function groupCommandActions(actions: readonly KiraCommandAction[]) {
  const groups = new Map<string, KiraCommandAction[]>();

  for (const action of actions) {
    const name = action.group?.trim() || "Actions";
    const list = groups.get(name);

    if (list) list.push(action);
    else groups.set(name, [action]);
  }

  return Array.from(groups.entries());
}

function CommandActionTrailing({
  action,
  hasSupportingText,
}: {
  action: KiraCommandAction;
  hasSupportingText: boolean;
}) {
  if (action.kind === "page") {
    return (
      <IconChevronRight
        aria-hidden="true"
        className={cn(
          "size-4 shrink-0 text-muted-foreground rtl:rotate-180",
          hasSupportingText && "mt-0.5",
        )}
      />
    );
  }

  if (action.shortcut) {
    return (
      <CommandShortcut aria-hidden="true">
        <Kbd keys={action.shortcut} size="sm" />
      </CommandShortcut>
    );
  }

  return null;
}

function CommandActionContent({
  action,
  descriptionId,
  reasonId,
}: {
  action: KiraCommandAction;
  descriptionId: string;
  reasonId: string;
}) {
  return (
    <span
      data-slot="command-item-content"
      className="grid min-w-0 flex-1 gap-1"
    >
      <span
        data-slot="command-item-label"
        className="font-medium leading-5 wrap-anywhere"
      >
        {action.label}
      </span>
      {action.description && (
        <span
          id={descriptionId}
          data-slot="command-item-description"
          className="text-xs leading-5 text-muted-foreground wrap-anywhere"
        >
          {action.description}
        </span>
      )}
      {action.disabledReason && (
        <span
          id={reasonId}
          data-slot="command-disabled-reason"
          className="text-xs leading-5 wrap-anywhere"
        >
          Unavailable: {action.disabledReason}
        </span>
      )}
    </span>
  );
}

function getActionDescribedBy(
  action: KiraCommandAction,
  descriptionId: string,
  reasonId: string,
) {
  return (
    [action.description && descriptionId, action.disabledReason && reasonId]
      .filter(Boolean)
      .join(" ") || undefined
  );
}

function CommandActionItem({
  action,
  commandId,
  blocked,
  onSelect,
}: {
  action: KiraCommandAction;
  commandId: string;
  blocked: boolean;
  onSelect: (action: KiraCommandAction) => void;
}) {
  const hasSupportingText = Boolean(
    action.description || action.disabledReason,
  );

  const actionId = `${commandId}-${encodeURIComponent(action.id)}`;
  const descriptionId = `${actionId}-description`;
  const reasonId = `${actionId}-reason`;

  return (
    <CommandItem
      value={action.id}
      keywords={[action.label, ...(action.keywords ?? [])]}
      disabled={blocked || action.disabled || Boolean(action.disabledReason)}
      aria-label={action.label}
      aria-describedby={getActionDescribedBy(action, descriptionId, reasonId)}
      onSelect={() => onSelect(action)}
      className={hasSupportingText ? "items-start py-3" : "items-center"}
    >
      {action.icon != null && (
        <span
          data-slot="command-item-icon"
          aria-hidden="true"
          className={cn(
            "shrink-0 text-muted-foreground [&_svg]:size-4",
            hasSupportingText && "mt-0.5",
          )}
        >
          {action.icon}
        </span>
      )}
      <CommandActionContent
        action={action}
        descriptionId={descriptionId}
        reasonId={reasonId}
      />
      <CommandActionTrailing
        action={action}
        hasSupportingText={hasSupportingText}
      />
    </CommandItem>
  );
}

function getCommandStatusMessage(execution: CommandExecution) {
  if (execution.status === "pending") {
    return `Running ${execution.action.label}…`;
  }

  if (execution.status === "idle") {
    return "Use ↑ ↓ to choose; Enter to run.";
  }

  return execution.message;
}

function getRetryableCommandAction(
  execution: CommandExecution,
  actions: readonly KiraCommandAction[],
) {
  if (execution.status !== "error") return undefined;
  const retryAction = findCommandAction(actions, execution.action.id);

  if (
    !retryAction ||
    retryAction.kind === "page" ||
    retryAction.disabled ||
    retryAction.disabledReason
  )
    return undefined;

  return retryAction;
}

function CommandFooter({
  actions,
  execution,
  pending,
  onCancel,
  onRetry,
}: {
  actions: readonly KiraCommandAction[];
  execution: CommandExecution;
  pending: boolean;
  onCancel: () => void;
  onRetry: (action: CommandLeafAction) => void;
}) {
  const retryLeaf = getRetryableCommandAction(execution, actions);

  return (
    <div
      data-slot="command-footer"
      className="flex min-h-12 shrink-0 items-center gap-3 border-t border-border px-3 py-2"
    >
      <output
        data-slot="command-status"
        aria-live="polite"
        aria-atomic="true"
        className="flex min-w-0 flex-1 items-start gap-2 text-xs leading-5 wrap-anywhere"
      >
        {pending && (
          <CommandBusyIndicator
            data-slot="command-pending-indicator"
            className="mt-0.5"
          />
        )}
        {execution.status === "success" && (
          <IconCheck
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-success"
          />
        )}
        {execution.status === "error" && (
          <IconAlertCircle
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-destructive"
          />
        )}
        <span
          key={execution.status}
          className="motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-150"
        >
          {getCommandStatusMessage(execution)}
        </span>
      </output>
      {pending && (
        <Button size="sm" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      )}
      {retryLeaf && (
        <Button size="sm" variant="outline" onClick={() => onRetry(retryLeaf)}>
          Retry
        </Button>
      )}
    </div>
  );
}

function CommandBreadcrumb({
  trail,
  pending,
  onBack,
}: {
  trail: CommandPageAction[];
  pending: boolean;
  onBack: () => void;
}) {
  return (
    <div
      data-slot="command-breadcrumb"
      className="flex min-w-0 shrink-0 items-center gap-2 border-b border-border px-2 py-3"
    >
      <Button
        size="sm"
        variant="ghost"
        onClick={onBack}
        disabled={pending}
        aria-label={
          trail.length > 1
            ? `Back to ${trail[trail.length - 2].label}`
            : "Back to all commands"
        }
      >
        <IconArrowLeft aria-hidden="true" className="size-4 rtl:rotate-180" />
        Back
      </Button>
      <span className="min-w-0 text-sm font-medium wrap-anywhere">
        {trail[trail.length - 1].label}
      </span>
    </div>
  );
}

function getCommandResultsKey(
  trail: CommandPageAction[],
  loading: boolean,
  loadError: string | undefined,
) {
  let stateKey = "ready";

  if (loading) stateKey = "loading";
  else if (loadError) stateKey = "error";

  return `${trail.map((page) => page.id).join("/")}:${stateKey}`;
}

function getCommandListBusy(
  loading: boolean,
  pending: boolean,
  listProps: KiraCommandProps["listProps"],
) {
  return loading || pending || listProps?.["aria-busy"] || undefined;
}

function CommandResults({
  commandId,
  trail,
  pageActions,
  listProps,
  loading,
  loadingLabel,
  loadError,
  onRetryLoad,
  emptyMessage,
  pending,
  onSelect,
}: {
  commandId: string;
  trail: CommandPageAction[];
  pageActions: readonly KiraCommandAction[];
  listProps: KiraCommandProps["listProps"];
  loading: boolean;
  loadingLabel: string;
  loadError: string | undefined;
  onRetryLoad: (() => void) | undefined;
  emptyMessage: React.ReactNode;
  pending: boolean;
  onSelect: (action: KiraCommandAction) => void;
}) {
  const blocked = pending || loading || Boolean(loadError);

  return (
    <CommandList
      {...listProps}
      aria-busy={getCommandListBusy(loading, pending, listProps)}
    >
      <div
        key={getCommandResultsKey(trail, loading, loadError)}
        data-slot="command-results"
        className="motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1 motion-safe:duration-150 motion-safe:ease-[cubic-bezier(0.23,1,0.32,1)]"
      >
        {loading && (
          <CommandLoading label={loadingLabel}>{loadingLabel}</CommandLoading>
        )}
        {loadError && (
          <div
            data-slot="command-load-error"
            className="grid gap-3 px-3 py-6 text-sm"
          >
            <output className="text-destructive">{loadError}</output>
            {onRetryLoad && (
              <Button
                size="sm"
                variant="outline"
                className="w-fit"
                onClick={onRetryLoad}
              >
                Retry loading
              </Button>
            )}
          </div>
        )}
        {!loading && !loadError && <CommandEmpty>{emptyMessage}</CommandEmpty>}
        {groupCommandActions(pageActions).map(([name, groupActions]) => (
          <CommandGroup key={name} value={name} heading={name}>
            {groupActions.map((action) => (
              <CommandActionItem
                key={action.id}
                action={action}
                commandId={commandId}
                blocked={blocked}
                onSelect={onSelect}
              />
            ))}
          </CommandGroup>
        ))}
      </div>
    </CommandList>
  );
}

function useCommandDialogShortcut(
  shortcut: boolean,
  isOpen: boolean,
  triggerRef: React.RefObject<HTMLButtonElement | null>,
  dialogActions: React.RefObject<DialogRootActions | null>,
) {
  React.useEffect(() => {
    if (!shortcut) return;

    const handleShortcut = (event: KeyboardEvent) =>
      handleCommandDialogShortcut(event, isOpen, triggerRef, dialogActions);

    document.addEventListener("keydown", handleShortcut);

    return () => document.removeEventListener("keydown", handleShortcut);
  }, [shortcut, isOpen, triggerRef, dialogActions]);
}

function isIgnoredCommandShortcut(event: KeyboardEvent) {
  return (
    event.defaultPrevented ||
    event.isComposing ||
    event.repeat ||
    event.altKey ||
    event.shiftKey ||
    event.key.toLowerCase() !== "k" ||
    (!event.metaKey && !event.ctrlKey)
  );
}

function isCommandShortcutTypingTarget(event: KeyboardEvent, isOpen: boolean) {
  return (
    !isOpen &&
    event.target instanceof Element &&
    !!event.target.closest(
      "input, textarea, select, [contenteditable='true'], [contenteditable=''], [role='combobox']",
    )
  );
}

function handleCommandDialogShortcut(
  event: KeyboardEvent,
  isOpen: boolean,
  triggerRef: React.RefObject<HTMLButtonElement | null>,
  dialogActions: React.RefObject<DialogRootActions | null>,
) {
  if (isIgnoredCommandShortcut(event)) return;
  const button = triggerRef.current;

  if (
    !button ||
    button.getClientRects().length === 0 ||
    (!isOpen && (button.disabled || button.closest("[inert]")))
  )
    return;

  if (isCommandShortcutTypingTarget(event, isOpen)) return;

  event.preventDefault();

  if (isOpen) dialogActions.current?.close();
  else button.click();
}
