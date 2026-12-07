/* oxlint-disable react/only-export-components -- public compound API and variants */
"use client";

import * as React from "react";
import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import {
  IconCheck,
  IconCopy,
  IconPlayerPause,
  IconPlayerPlay,
  IconArrowDown,
} from "@tabler/icons-react";
import { cva, type VariantProps } from "class-variance-authority";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { toast } from "@/components/ui/toast";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { cn } from "cn";
import {
  formatCodeSource,
  loadCodeHighlighter,
  tokenizeCode,
  type CodeToken,
  type CodeTokenCache,
} from "@/lib/code-presentation";
import {
  isFunctionProp,
  isStringProp,
  omitComponentProps,
  resolveComponentDefaults,
} from "@/lib/component-utils";

type MonacoTheme =
  | "vitesse-dark"
  | "vitesse-light"
  | "github-dark"
  | "github-dark-default"
  | "github-light"
  | "nord"
  | "one-dark-pro"
  | "dracula"
  | "tokyo-night";

const codeBlockVariants = cva(
  "relative min-w-0 overflow-hidden rounded-lg border border-border text-foreground",
  {
    variants: { variant: { default: "bg-muted/30", light: "bg-background" } },
    defaultVariants: { variant: "default" },
  },
);

interface CodeBlockProps
  extends
    Omit<useRender.ComponentProps<"div">, "className" | "onChange" | "onCopy">,
    VariantProps<typeof codeBlockVariants> {
  className?: string;
  code?: string;
  language?: string;
  showLineNumbers?: boolean;
  theme?: MonacoTheme;
  themeMode?: "light" | "dark" | "system";
  lightTheme?: MonacoTheme;
  darkTheme?: MonacoTheme;
  readOnly?: boolean;
  height?: string | number;
  minimap?: boolean;
  fontSize?: number;
  fontFamily?: string;
  wordWrap?: "on" | "off" | "bounded";
  editable?: boolean;
  onChange?: (value: string) => void;
  editor?: "plain" | "monaco";
  filename?: string;
  showCopy?: boolean;
  copyValue?: string;
  copyFeedback?: "inline" | "toast";
  onCopy?: (value: string) => void | Promise<void>;
  onCopyError?: (error: Error) => void;
  loading?: boolean;
  disabled?: boolean;
  disabledReason?: string;
  startLine?: number;
  highlightLines?: number[];
  addedLines?: number[];
  removedLines?: number[];
  copyFormat?: "raw" | "shell";
  streaming?: boolean;
  followOutput?: boolean;
  formatCode?: boolean;
  syntaxHighlight?: boolean;
  showViewTabs?: boolean;
  preview?: React.ReactNode;
}

type MonacoInstance = Awaited<ReturnType<typeof import("modern-monaco").init>>;

type MonacoEditor = ReturnType<MonacoInstance["editor"]["create"]>;

type MonacoModel = ReturnType<MonacoInstance["editor"]["createModel"]>;

type CopyState = "idle" | "copying" | "copied" | "error";

interface FormattedCodeState {
  source: string;
  language: string;
  code: string;
  error: boolean;
}

interface CodeBlockContextValue {
  code: string;
  language: string;
  filename?: string;
  showLineNumbers: boolean;
  wordWrap: "on" | "off" | "bounded";
  fontSize: number;
  fontFamily: string;
  copyState: CopyState;
  copyMessage: string;
  copy: () => void;
  copyFeedback: "inline" | "toast";
  disabled: boolean;
  loading: boolean;
  copyAvailable: boolean;
  startLine: number;
  highlightLines: number[];
  addedLines: number[];
  removedLines: number[];
  syntaxHighlight: boolean;
  streaming: boolean;
  updatesPaused: boolean;
  themeMode: "light" | "dark" | "system";
  darkCode: boolean;
  onScroll: (element: HTMLPreElement) => void;
}

const COPY_BUTTON_LABELS: Record<CopyState, string> = {
  idle: "Copy",
  copying: "Copying…",
  copied: "Copied",
  error: "Copy",
};

const LINE_CHANGE_BG = {
  removed: "bg-destructive/10",
  added: "bg-success/10",
} as const;

const LINE_CHANGE_MARKERS = {
  removed: "−",
  added: "+",
} as const;

// SAFETY: Immutable fallback tokens preserve the component's public default values.
const CODE_BLOCK_DEFAULTS = {
  code: "",
  language: "tsx",
  showLineNumbers: true,
  themeMode: "system",
  lightTheme: "github-light",
  darkTheme: "vitesse-dark",
  readOnly: true,
  height: "auto",
  minimap: false,
  fontSize: 14,
  fontFamily: "var(--font-mono, ui-monospace, monospace)",
  wordWrap: "on",
  editable: false,
  editor: "monaco",
  showCopy: true,
  copyFeedback: "inline",
  loading: false,
  disabled: false,
  startLine: 1,
  highlightLines: [],
  addedLines: [],
  removedLines: [],
  copyFormat: "raw",
  streaming: false,
  followOutput: false,
  formatCode: true,
  syntaxHighlight: true,
  showViewTabs: true,
} as const;

// SAFETY: This immutable list names the composition props removed from the native root.
const CODE_BLOCK_COMPOSITION_KEYS = [
  "code",
  "language",
  "filename",
  "className",
  "showLineNumbers",
  "theme",
  "themeMode",
  "lightTheme",
  "darkTheme",
  "readOnly",
  "height",
  "minimap",
  "fontSize",
  "fontFamily",
  "wordWrap",
  "editable",
  "variant",
  "onChange",
  "editor",
  "showCopy",
  "copyValue",
  "copyFeedback",
  "onCopy",
  "onCopyError",
  "loading",
  "disabled",
  "disabledReason",
  "startLine",
  "highlightLines",
  "addedLines",
  "removedLines",
  "copyFormat",
  "streaming",
  "followOutput",
  "formatCode",
  "syntaxHighlight",
  "showViewTabs",
  "preview",
  "children",
  "ref",
  "render",
  "style",
] as const;

const CodeBlockContext = React.createContext<CodeBlockContextValue | null>(
  null,
);

function useCodeContext() {
  const value = React.useContext(CodeBlockContext);

  if (!value) throw new Error("Code block parts must be used inside CodeBlock");

  return value;
}

function writeClipboardText(value: string, adapter?: CodeBlockProps["onCopy"]) {
  if (adapter) return adapter(value);

  if (!navigator.clipboard?.writeText)
    throw new Error("Select the code and copy it with your keyboard.");

  return navigator.clipboard.writeText(value);
}

function reportCodeCopyError(
  attempt: number,
  request: React.RefObject<number>,
  reason: Error,
  setState: React.Dispatch<React.SetStateAction<CopyState>>,
  setMessage: React.Dispatch<React.SetStateAction<string>>,
  onError: CodeBlockProps["onCopyError"],
  feedback: "inline" | "toast",
) {
  if (attempt !== request.current) return;

  setState("error");
  setMessage("Copy failed. Select the code and copy it with your keyboard.");
  onError?.(reason);

  if (feedback === "toast")
    toast.error("Code was not copied", {
      description: "Select the code and copy it with your keyboard.",
    });
}

function useClipboard(
  value: string,
  filename: string | undefined,
  feedback: "inline" | "toast",
  adapter?: CodeBlockProps["onCopy"],
  onError?: CodeBlockProps["onCopyError"],
) {
  const [state, setState] = React.useState<CopyState>("idle");
  const [message, setMessage] = React.useState("");
  const [previousValue, setPreviousValue] = React.useState(value);
  const request = React.useRef(0);
  const pending = React.useRef(false);

  const timeout = React.useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );

  if (previousValue !== value) {
    setPreviousValue(value);
    setState("idle");
    setMessage("");
  }

  React.useEffect(() => {
    request.current += 1;
    pending.current = false;
    clearTimeout(timeout.current);

    return () => {
      request.current += 1;
      pending.current = false;
      clearTimeout(timeout.current);
    };
  }, [value]);

  const copy = async () => {
    if (pending.current) return;
    pending.current = true;
    const attempt = ++request.current;
    setState("copying");
    setMessage("");

    try {
      await writeClipboardText(value, adapter);

      if (attempt !== request.current) return;
      setState("copied");
      const text = filename ? `Copied ${filename}` : "Code copied";
      setMessage(text);

      if (feedback === "toast") toast.success(text);
      clearTimeout(timeout.current);
      timeout.current = setTimeout(() => {
        setState("idle");
        setMessage("");
      }, 2000);
    } catch (error) {
      const reason =
        error instanceof Error
          ? error
          : new Error(
              "Copy failed. Select the code and copy it with your keyboard.",
            );

      reportCodeCopyError(
        attempt,
        request,
        reason,
        setState,
        setMessage,
        onError,
        feedback,
      );
    } finally {
      if (attempt === request.current) pending.current = false;
    }
  };

  return { state, message, copy };
}

/** Follow the app theme as well as OS changes without setting React state in effects. */
function subscribeTheme(notify: () => void) {
  const query = window.matchMedia("(prefers-color-scheme: dark)");
  const observer = new MutationObserver(notify);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class", "data-theme"],
  });
  query.addEventListener("change", notify);

  return () => {
    observer.disconnect();
    query.removeEventListener("change", notify);
  };
}

function getDarkTheme() {
  if (document.documentElement.classList.contains("dark")) return true;

  if (document.documentElement.classList.contains("light")) return false;

  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

/** Initialize only after a host has measurable space, including a hidden panel reveal. */
function useEditorVisible(host: HTMLElement | null, retain = true) {
  const store = React.useMemo(
    () => createEditorVisibilityStore(host, retain),
    [host, retain],
  );

  return React.useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    () => false,
  );
}

function createEditorVisibilityStore(
  host: HTMLElement | null,
  retain: boolean,
) {
  let seen = false;
  let intersects = retain || typeof IntersectionObserver === "undefined";

  return {
    getSnapshot: () => {
      const active = Boolean(
        host &&
        intersects &&
        document.visibilityState !== "hidden" &&
        host.getClientRects().length &&
        host.clientWidth > 0,
      );

      if (active) seen = true;

      return retain ? seen : active;
    },
    subscribe: (notify: () => void) => {
      if (!host) return () => {};

      const resize =
        typeof ResizeObserver === "undefined"
          ? undefined
          : new ResizeObserver(notify);

      const intersection =
        typeof IntersectionObserver === "undefined"
          ? undefined
          : new IntersectionObserver(([entry]) => {
              intersects = entry.isIntersecting;
              notify();
            });

      resize?.observe(host);
      intersection?.observe(host);
      document.addEventListener("visibilitychange", notify);

      return () => {
        resize?.disconnect();
        intersection?.disconnect();
        document.removeEventListener("visibilitychange", notify);
      };
    },
  };
}

interface CodeEditorProps {
  value: string;
  language: string;
  theme: MonacoTheme;
  fontSize: number;
  fontFamily: string;
  wordWrap: "on" | "off" | "bounded";
  showLineNumbers: boolean;
  minimap: boolean;
  onChange: (value: string) => void;
  disabled: boolean;
  filename?: string;
}

interface SubscribeCodeEditorArgs {
  host: HTMLDivElement | null;
  visible: boolean;
  current: () => CodeEditorProps;
  id: string;
  monacoRef: React.RefObject<MonacoInstance | null>;
  modelRef: React.RefObject<MonacoModel | null>;
  editorRef: React.RefObject<MonacoEditor | null>;
  applying: React.RefObject<boolean>;
  notifyChange: (value: string) => void;
  setStatus: React.Dispatch<
    React.SetStateAction<"loading" | "ready" | "error">
  >;
}

function subscribeCodeEditor({
  host,
  visible,
  current,
  id,
  monacoRef,
  modelRef,
  editorRef,
  applying,
  notifyChange,
  setStatus,
}: SubscribeCodeEditorArgs) {
  if (!host || !visible) return;
  let cancelled = false;
  let editor: MonacoEditor | undefined;
  let model: MonacoModel | undefined;
  let listener: { dispose: () => void } | undefined;

  const initialize = async () => {
    try {
      const { init } = await import("modern-monaco");
      const configuration = current();
      const monaco = await init({ defaultTheme: configuration.theme });

      if (cancelled) return;
      const latest = current();
      model = monaco.editor.createModel(
        latest.value,
        latest.language,
        monaco.Uri.parse(
          `inmemory://kira-code/${encodeURIComponent(id)}.${latest.language}`,
        ),
      );
      editor = monaco.editor.create(host, {
        model,
        theme: latest.theme,
        automaticLayout: true,
        fontSize: latest.fontSize,
        fontFamily: latest.fontFamily,
        lineNumbers: latest.showLineNumbers ? "on" : "off",
        minimap: { enabled: latest.minimap },
        readOnly: latest.disabled,
        wordWrap: latest.wordWrap,
        tabSize: 2,
        padding: { top: 16, bottom: 16 },
        scrollBeyondLastLine: false,
        ariaLabel: latest.filename ? `Edit ${latest.filename}` : "Edit code",
        accessibilitySupport: "on",
        renderLineHighlight: "line",
      });
      monacoRef.current = monaco;
      modelRef.current = model;
      editorRef.current = editor;
      listener = model.onDidChangeContent(() => {
        if (!applying.current && model) notifyChange(model.getValue());
      });
      setStatus("ready");
    } catch {
      if (!cancelled) setStatus("error");
    }
  };

  void initialize();

  return () => {
    cancelled = true;
    listener?.dispose();
    editor?.dispose();
    model?.dispose();
    editorRef.current = null;
    modelRef.current = null;
    monacoRef.current = null;
  };
}

function renderCodeEditorFallback(
  status: "loading" | "ready" | "error",
  setRetry: React.Dispatch<React.SetStateAction<number>>,
  props: CodeEditorProps,
) {
  return (
    <div
      data-slot="code-block-editor-fallback"
      className="absolute inset-0 flex min-h-0 flex-col"
    >
      {status === "error" && (
        <div
          data-slot="code-block-editor-error"
          className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2 text-xs"
        >
          <span>Advanced editor unavailable. You can keep editing below.</span>
          <Button
            size="xs"
            variant="outline"
            onClick={() => setRetry((value) => value + 1)}
          >
            Retry editor
          </Button>
        </div>
      )}
      <textarea
        data-slot="code-block-editor-input"
        aria-label={props.filename ? `Edit ${props.filename}` : "Edit code"}
        spellCheck={false}
        value={props.value}
        disabled={props.disabled}
        onChange={(event) => props.onChange(event.target.value)}
        className="min-h-0 flex-1 resize-none bg-transparent p-4 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
        style={{
          fontFamily: props.fontFamily,
          fontSize: props.fontSize,
          whiteSpace: props.wordWrap === "off" ? "pre" : "pre-wrap",
        }}
      />
    </div>
  );
}

function CodeEditor(props: CodeEditorProps) {
  const [host, setHost] = React.useState<HTMLDivElement | null>(null);

  const [status, setStatus] = React.useState<"loading" | "ready" | "error">(
    "loading",
  );

  const [retry, setRetry] = React.useState(0);
  const visible = useEditorVisible(host);
  const modelRef = React.useRef<MonacoModel | null>(null);
  const editorRef = React.useRef<MonacoEditor | null>(null);
  const monacoRef = React.useRef<MonacoInstance | null>(null);
  const applying = React.useRef(false);
  const id = React.useId();
  const current = React.useEffectEvent(() => props);

  const notifyChange = React.useEffectEvent((value: string) =>
    props.onChange(value),
  );

  React.useEffect(() => {
    return subscribeCodeEditor({
      host,
      visible,
      current,
      id,
      monacoRef,
      modelRef,
      editorRef,
      applying,
      notifyChange,
      setStatus,
    });
  }, [host, visible, id, retry]);
  React.useEffect(() => {
    const model = modelRef.current;

    if (!model || model.getValue() === props.value) return;
    applying.current = true;

    try {
      model.setValue(props.value);
    } finally {
      applying.current = false;
    }
  }, [props.value]);
  React.useEffect(() => {
    const editor = editorRef.current;
    const model = modelRef.current;
    const monaco = monacoRef.current;

    if (!editor || !model || !monaco) return;
    editor.updateOptions({
      fontSize: props.fontSize,
      fontFamily: props.fontFamily,
      wordWrap: props.wordWrap,
      lineNumbers: props.showLineNumbers ? "on" : "off",
      minimap: { enabled: props.minimap },
      readOnly: props.disabled,
    });
    monaco.editor.setModelLanguage(model, props.language);
    monaco.editor.setTheme(props.theme);
  }, [
    props.fontSize,
    props.fontFamily,
    props.wordWrap,
    props.showLineNumbers,
    props.minimap,
    props.disabled,
    props.language,
    props.theme,
  ]);

  return (
    <div data-slot="code-block-editor" className="relative h-full min-h-32">
      <div
        data-slot="code-block-monaco-host"
        ref={setHost}
        className={cn("h-full w-full", status !== "ready" && "invisible")}
      />
      {status !== "ready" && renderCodeEditorFallback(status, setRetry, props)}
    </div>
  );
}

function resolveCodeBlockDisplaySettings(
  resolved: ReturnType<
    typeof resolveComponentDefaults<CodeBlockProps, typeof CODE_BLOCK_DEFAULTS>
  >,
  systemDark: boolean,
) {
  return {
    resolvedTheme:
      resolved.theme ??
      (resolved.themeMode === "dark" ||
      (resolved.themeMode === "system" && systemDark)
        ? resolved.darkTheme
        : resolved.lightTheme),
    safeFontSize: Number.isFinite(resolved.fontSize)
      ? Math.max(10, Math.min(32, resolved.fontSize))
      : 14,
    editableNow: resolved.editable || !resolved.readOnly,
  };
}

function canFormatCodeBlock(
  resolved: ReturnType<
    typeof resolveComponentDefaults<CodeBlockProps, typeof CODE_BLOCK_DEFAULTS>
  >,
  editableNow: boolean,
  updatesPaused: boolean,
  source: string,
) {
  return (
    resolved.formatCode &&
    !(editableNow && !resolved.showViewTabs) &&
    !resolved.streaming &&
    !updatesPaused &&
    !resolved.highlightLines.length &&
    !resolved.addedLines.length &&
    !resolved.removedLines.length &&
    source.length <= 100_000
  );
}

function deriveCodeBlockPresentation(
  resolved: ReturnType<
    typeof resolveComponentDefaults<CodeBlockProps, typeof CODE_BLOCK_DEFAULTS>
  >,
  editableNow: boolean,
  streamPaused: boolean,
  snapshot: string,
  draft: string,
  formatted: FormattedCodeState | null,
  view: string,
) {
  const updatesPaused = streamPaused && !editableNow;
  const source = updatesPaused ? snapshot : draft;

  // Preserve caller line coordinates and partial streamed buffers verbatim.
  const canFormat = canFormatCodeBlock(
    resolved,
    editableNow,
    updatesPaused,
    source,
  );

  const formatMatches =
    formatted?.source === source && formatted.language === resolved.language;

  const displayed =
    view === "formatted" && canFormat && formatMatches && formatted
      ? formatted.code
      : source;

  return {
    updatesPaused,
    source,
    canFormat,
    formatMatches,
    displayed,
  };
}

function deriveCodeBlockMetrics(
  resolved: ReturnType<
    typeof resolveComponentDefaults<CodeBlockProps, typeof CODE_BLOCK_DEFAULTS>
  >,
  displayed: string,
  safeFontSize: number,
) {
  const firstLine = Number.isFinite(resolved.startLine)
    ? Math.max(1, Math.floor(resolved.startLine))
    : 1;

  const cleanCopy = displayed
    .split("\n")
    .filter((_, index) => !resolved.removedLines.includes(firstLine + index))
    .map((line) =>
      resolved.copyFormat === "shell" && line.startsWith("$ ")
        ? line.slice(2)
        : line,
    )
    .join("\n");

  const calculatedHeight =
    resolved.height === "auto"
      ? Math.min(
          480,
          Math.max(
            128,
            displayed.split("\n").length * Math.ceil(safeFontSize * 1.6) + 32,
          ),
        )
      : resolved.height;

  return { firstLine, cleanCopy, calculatedHeight };
}

function useCodeBlockState(componentProps: CodeBlockProps) {
  const nativeProps = omitComponentProps(
    componentProps,
    CODE_BLOCK_COMPOSITION_KEYS,
  );

  const resolved = resolveComponentDefaults(
    componentProps,
    CODE_BLOCK_DEFAULTS,
  );

  const [element, setElement] = React.useState<HTMLDivElement | null>(null);
  const visible = useEditorVisible(element, false);

  const systemDark = React.useSyncExternalStore(
    subscribeTheme,
    getDarkTheme,
    () => false,
  );

  const display = resolveCodeBlockDisplaySettings(resolved, systemDark);

  const [view, setView] = React.useState(
    display.editableNow ? "source" : "formatted",
  );

  const [previewView, setPreviewView] = React.useState(
    componentProps.preview === undefined ? "code" : "preview",
  );

  const [formatted, setFormatted] = React.useState<FormattedCodeState | null>(
    null,
  );

  const [draft, setDraft] = React.useState(resolved.code);
  const [previousCode, setPreviousCode] = React.useState(resolved.code);

  if (previousCode !== resolved.code) {
    setPreviousCode(resolved.code);
    setDraft(resolved.code);
  }

  const [streamPaused, setStreamPaused] = React.useState(false);
  const [snapshot, setSnapshot] = React.useState(draft);
  const [following, setFollowing] = React.useState(true);
  const viewportRef = React.useRef<HTMLPreElement | null>(null);

  const presentation = deriveCodeBlockPresentation(
    resolved,
    display.editableNow,
    streamPaused,
    snapshot,
    draft,
    formatted,
    view,
  );

  const metrics = deriveCodeBlockMetrics(
    resolved,
    presentation.displayed,
    display.safeFontSize,
  );

  const editSource =
    display.editableNow && (!resolved.showViewTabs || view === "source");

  return {
    ...componentProps,
    ...resolved,
    nativeProps,
    setElement,
    visible,
    view,
    setView,
    previewView,
    setPreviewView,
    formatted,
    setFormatted,
    draft,
    setDraft,
    systemDark,
    ...display,
    streamPaused,
    setStreamPaused,
    setSnapshot,
    following,
    setFollowing,
    viewportRef,
    ...presentation,
    ...metrics,
    editSource,
  };
}

type CodeBlockState = ReturnType<typeof useCodeBlockState>;

function useCodeFormatEffect(state: CodeBlockState) {
  const { setFormatted } = state;

  React.useEffect(() => {
    if (
      !state.visible ||
      state.previewView !== "code" ||
      state.view !== "formatted" ||
      !state.canFormat ||
      !state.source ||
      state.formatMatches
    )
      return;
    let cancelled = false;
    void formatCodeSource(state.source, state.language)
      .then((code) => {
        if (!cancelled)
          setFormatted({
            source: state.source,
            language: state.language,
            code: code.replace(/\n$/, ""),
            error: false,
          });
      })
      .catch(() => {
        if (!cancelled)
          setFormatted({
            source: state.source,
            language: state.language,
            code: state.source,
            error: true,
          });
      });

    return () => {
      cancelled = true;
    };
  }, [
    state.visible,
    state.previewView,
    state.view,
    state.canFormat,
    state.source,
    state.language,
    state.formatMatches,
    setFormatted,
  ]);
}

function useCodeBlockActions(state: CodeBlockState) {
  const { viewportRef, setDraft, onChange, setStreamPaused, setFollowing } =
    state;

  useCodeFormatEffect(state);

  const clipboard = useClipboard(
    state.copyValue ?? state.cleanCopy,
    state.filename,
    state.copyFeedback,
    state.onCopy,
    state.onCopyError,
  );

  React.useEffect(() => {
    const viewport = viewportRef.current;

    if (
      viewport &&
      state.streaming &&
      state.followOutput &&
      state.following &&
      !state.updatesPaused
    )
      viewport.scrollTop = viewport.scrollHeight;
  }, [
    state.displayed,
    state.streaming,
    state.followOutput,
    state.following,
    state.updatesPaused,
    viewportRef,
  ]);

  const update = (value: string) => {
    setDraft(value);
    onChange?.(value);
  };

  const jumpToLatest = () => {
    setStreamPaused(false);
    setFollowing(true);
    requestAnimationFrame(() => {
      const viewport = viewportRef.current;

      if (viewport) viewport.scrollTop = viewport.scrollHeight;
    });
  };

  return { clipboard, update, jumpToLatest };
}

type CodeBlockActionsResult = ReturnType<typeof useCodeBlockActions>;

function shouldExposeCodeBlockStatus(
  state: CodeBlockState,
  copyState: CopyState,
) {
  return (
    copyState === "error" ||
    state.loading ||
    state.streaming ||
    state.updatesPaused ||
    (state.formatMatches &&
      state.formatted?.error &&
      state.view === "formatted") ||
    state.disabledReason
  );
}

function getCodeBlockStatusText(state: CodeBlockState) {
  if (state.loading) return "Loading code…";

  if (state.updatesPaused)
    return "Updates paused. Resume to see the latest code.";

  if (state.streaming) return "Receiving code…";

  if (
    state.formatMatches &&
    state.formatted?.error &&
    state.view === "formatted"
  )
    return "Could not format this snippet. Source is preserved.";

  return state.disabledReason ?? "";
}

function renderCodeBlockStatus(
  state: CodeBlockState,
  copyState: CopyState,
  copyMessage: string,
) {
  const showStatus = shouldExposeCodeBlockStatus(state, copyState);

  return (
    <div
      data-slot="code-block-status"
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- This existing live region preserves its block layout and div ref contract; output introduces form-associated semantics.
      role="status"
      aria-live={state.copyFeedback === "toast" ? "off" : "polite"}
      aria-atomic="true"
      className={cn(
        showStatus
          ? "flex flex-wrap items-center gap-2 border-t border-border px-3 py-2 text-xs text-muted-foreground"
          : "sr-only",
      )}
    >
      {state.streaming && !state.updatesPaused && (
        <span
          data-slot="code-block-stream-indicator"
          aria-hidden="true"
          className="inline-flex size-3 items-center justify-center"
        >
          {/* kira-kit-ignore spacing-scale: non-control indicator dot on the compact ladder */}
          <span className="size-1.5 rounded-full bg-info" />
        </span>
      )}
      {copyMessage || getCodeBlockStatusText(state)}
    </div>
  );
}

function renderCodeBlockBody(
  state: CodeBlockState,
  update: (value: string) => void,
) {
  if (!state.editSource)
    return <CodeBlockContent ref={state.viewportRef} className="h-full" />;

  if (state.editor === "monaco") {
    return (
      <CodeEditor
        value={state.draft}
        language={state.language}
        theme={state.resolvedTheme}
        fontSize={state.safeFontSize}
        fontFamily={state.fontFamily}
        wordWrap={state.wordWrap}
        showLineNumbers={state.showLineNumbers}
        minimap={state.minimap}
        onChange={update}
        disabled={state.disabled}
        filename={state.filename}
      />
    );
  }

  return (
    <textarea
      data-slot="code-block-plain-editor"
      aria-label={state.filename ? `Edit ${state.filename}` : "Edit code"}
      value={state.draft}
      disabled={state.disabled}
      spellCheck={false}
      onChange={(event) => update(event.target.value)}
      className="block h-full w-full resize-none bg-transparent p-4 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      style={{
        fontSize: state.safeFontSize,
        fontFamily: state.fontFamily,
        whiteSpace: state.wordWrap === "off" ? "pre" : "pre-wrap",
      }}
    />
  );
}

function renderCodeBlockHeader(state: CodeBlockState) {
  return (
    <CodeBlockHeader className="gap-x-4 bg-muted/20">
      <CodeBlockTitle className="basis-full text-muted-foreground sm:basis-32">
        {state.filename ?? state.language}
      </CodeBlockTitle>
      <div
        data-slot="code-block-toolbar-controls"
        className="flex min-w-0 max-w-full flex-wrap items-center gap-2"
      >
        {state.showViewTabs && (
          <TabsList
            data-slot="code-block-view-tabs-list"
            aria-label="Code presentation"
            className="shrink-0 rounded-md border border-border/70 bg-muted/40 p-0.5"
          >
            {/* kira-kit-ignore spacing-scale: code-block tab chrome keeps compact optical metrics */}
            <TabsTrigger
              data-slot="code-block-formatted-tab"
              value="formatted"
              className="min-h-11 px-2.5 py-1 text-xs data-[active]:bg-muted data-[active]:font-medium data-[active]:shadow-none transition-[color,background-color] duration-150 sm:min-h-8"
            >
              Formatted
            </TabsTrigger>
            {/* kira-kit-ignore spacing-scale: code-block tab chrome keeps compact optical metrics */}
            <TabsTrigger
              data-slot="code-block-source-tab"
              value="source"
              className="min-h-11 px-2.5 py-1 text-xs data-[active]:bg-muted data-[active]:font-medium data-[active]:shadow-none transition-[color,background-color] duration-150 sm:min-h-8"
            >
              Source
            </TabsTrigger>
          </TabsList>
        )}
        <CodeBlockActions>
          {!state.editableNow && (state.streaming || state.streamPaused) && (
            <Button
              data-slot="code-block-stream-pause"
              size="sm"
              variant="ghost"
              aria-pressed={state.streamPaused}
              className="min-h-11 sm:min-h-8"
              onClick={() => {
                if (!state.streamPaused) state.setSnapshot(state.draft);
                state.setStreamPaused((value) => !value);
              }}
            >
              {state.streamPaused ? (
                <IconPlayerPlay className="size-4" aria-hidden="true" />
              ) : (
                <IconPlayerPause className="size-4" aria-hidden="true" />
              )}
              {state.streamPaused ? "Resume updates" : "Pause updates"}
            </Button>
          )}
          {state.showCopy && <CodeBlockCopyButton />}
        </CodeBlockActions>
      </div>
    </CodeBlockHeader>
  );
}

function renderCodeBlockDefault(
  state: CodeBlockState,
  actions: CodeBlockActionsResult,
) {
  const body = (
    <div
      data-slot="code-block-body"
      className="relative min-w-0 overflow-auto"
      style={{ height: state.calculatedHeight }}
    >
      {renderCodeBlockBody(state, actions.update)}
    </div>
  );

  const showFollow =
    !state.editableNow &&
    state.followOutput &&
    (!state.following || state.streamPaused);

  return (
    <>
      {state.showViewTabs ? (
        <Tabs
          data-slot="code-block-view-tabs"
          variant="soft"
          showIndicator={false}
          value={state.view}
          onValueChange={(next) => {
            if (isStringProp(next)) state.setView(next);
          }}
        >
          {renderCodeBlockHeader(state)}
          {["formatted", "source"].map((mode) => (
            <TabsContent
              data-slot="code-block-view-panel"
              key={mode}
              value={mode}
              animation="none"
              className="mt-0"
            >
              {mode === state.view && body}
            </TabsContent>
          ))}
        </Tabs>
      ) : (
        <>
          {renderCodeBlockHeader(state)}
          {body}
        </>
      )}
      {renderCodeBlockStatus(
        state,
        actions.clipboard.state,
        actions.clipboard.message,
      )}
      {showFollow && (
        <Button
          data-slot="code-block-follow"
          variant="secondary"
          size="sm"
          onClick={actions.jumpToLatest}
          className="m-3 min-h-11 sm:min-h-8"
        >
          <IconArrowDown className="size-4" aria-hidden="true" />
          Show latest code
        </Button>
      )}
    </>
  );
}

function renderCodeBlockChildren(
  state: CodeBlockState,
  actions: CodeBlockActionsResult,
) {
  if (state.children !== undefined) {
    return (
      <>
        {state.children}
        {renderCodeBlockStatus(
          state,
          actions.clipboard.state,
          actions.clipboard.message,
        )}
      </>
    );
  }

  if (state.preview === undefined)
    return renderCodeBlockDefault(state, actions);

  return (
    <Tabs
      data-slot="code-block-preview-tabs"
      variant="underline"
      showIndicator={false}
      value={state.previewView}
      onValueChange={(next) => {
        if (isStringProp(next)) state.setPreviewView(next);
      }}
    >
      <TabsList
        data-slot="code-block-preview-tabs-list"
        aria-label="Example view"
        className="w-full gap-1 bg-muted/20 px-3"
      >
        <TabsTrigger
          value="preview"
          className="min-h-11 py-2 data-[active]:border-foreground data-[active]:text-foreground data-[active]:font-medium transition-[color,border-color] duration-150 sm:min-h-10"
        >
          Preview
        </TabsTrigger>
        <TabsTrigger
          value="code"
          className="min-h-11 py-2 data-[active]:border-foreground data-[active]:text-foreground data-[active]:font-medium transition-[color,border-color] duration-150 sm:min-h-10"
        >
          Code
        </TabsTrigger>
      </TabsList>
      <TabsContent
        data-slot="code-block-preview-panel"
        value="preview"
        animation="none"
        keepMounted
        className="mt-0 p-4"
      >
        {state.preview}
      </TabsContent>
      <TabsContent
        data-slot="code-block-preview-code-panel"
        value="code"
        animation="none"
        keepMounted
        className="mt-0"
      >
        {renderCodeBlockDefault(state, actions)}
      </TabsContent>
    </Tabs>
  );
}

function buildCodeBlockRootProps(
  state: CodeBlockState,
  actions: CodeBlockActionsResult,
) {
  const busy = state.loading || (state.streaming && !state.updatesPaused);

  // SAFETY: Native element props are valid; data attributes and numeric CSS custom properties extend React's closed types.
  return mergeProps<"div">(
    {
      "data-slot": "code-block",
      "data-language": state.language,
      "data-readonly": !state.editableNow || undefined,
      "data-loading": state.loading || undefined,
      "data-streaming": state.streaming || undefined,
      "data-paused": state.updatesPaused || undefined,
      "data-disabled": state.disabled || undefined,
      "data-code-theme": state.themeMode,
      "aria-busy": busy || undefined,
      className: cn(
        codeBlockVariants({ variant: state.variant }),
        state.className,
      ),
      style: state.style,
      children: renderCodeBlockChildren(state, actions),
    } as React.ComponentProps<"div">,
    state.nativeProps,
  );
}

function buildCodeBlockContext(
  state: CodeBlockState,
  actions: CodeBlockActionsResult,
): CodeBlockContextValue {
  const { setFollowing } = state;
  const copyText = state.copyValue ?? state.cleanCopy;

  return {
    code: state.displayed,
    language: state.language,
    filename: state.filename,
    showLineNumbers: state.showLineNumbers,
    wordWrap: state.wordWrap,
    fontSize: state.safeFontSize,
    fontFamily: state.fontFamily,
    copyState: actions.clipboard.state,
    copyMessage: actions.clipboard.message,
    copy: () => {
      if (!state.loading && !state.disabled && copyText)
        void actions.clipboard.copy();
    },
    copyFeedback: state.copyFeedback,
    disabled: state.disabled,
    loading: state.loading,
    copyAvailable: Boolean(copyText),
    startLine: state.firstLine,
    highlightLines: state.highlightLines,
    addedLines: state.addedLines,
    removedLines: state.removedLines,
    syntaxHighlight: state.syntaxHighlight,
    streaming: state.streaming,
    updatesPaused: state.updatesPaused,
    themeMode: state.themeMode,
    darkCode:
      state.themeMode === "dark" ||
      (state.themeMode === "system" && state.systemDark),
    onScroll: (element) => {
      if (state.followOutput)
        setFollowing(
          element.scrollHeight - element.scrollTop - element.clientHeight < 4,
        );
    },
  };
}

function CodeBlock(componentProps: CodeBlockProps) {
  const state = useCodeBlockState(componentProps);
  const actions = useCodeBlockActions(state);

  const rendered = useRender({
    defaultTagName: "div",
    render: state.render,
    ref: [state.ref ?? null, state.setElement],
    props: buildCodeBlockRootProps(state, actions),
  });

  return (
    <CodeBlockContext.Provider value={buildCodeBlockContext(state, actions)}>
      {rendered}
    </CodeBlockContext.Provider>
  );
}

function CodeBlockHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="code-block-header"
      className={cn(
        "flex min-w-0 flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/50 px-3 py-2",
        className,
      )}
      {...props}
    />
  );
}

function CodeBlockTitle({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="code-block-title"
      className={cn(
        "min-w-0 flex-1 font-mono text-xs wrap-anywhere",
        className,
      )}
      {...props}
    />
  );
}

function CodeBlockActions({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="code-block-actions"
      className={cn("flex shrink-0 items-center gap-1", className)}
      {...props}
    />
  );
}

interface CodeBlockCopyButtonProps extends React.ComponentProps<typeof Button> {
  label?: string;
}

function CodeBlockCopyButton({
  label = "Copy code",
  className,
  onClick,
  ...props
}: CodeBlockCopyButtonProps) {
  const context = useCodeContext();
  const reducedMotion = useReducedMotion();

  return (
    <Button
      data-slot="code-block-copy-button"
      type="button"
      variant="ghost"
      size="sm"
      aria-label={label}
      aria-busy={context.copyState === "copying" || undefined}
      className={cn(
        "min-h-11 sm:min-h-8",
        reducedMotion && "transition-none",
        className,
      )}
      {...props}
      disabled={
        props.disabled ||
        context.disabled ||
        context.loading ||
        !context.copyAvailable ||
        context.copyState === "copying"
      }
      onClick={(event) => {
        onClick?.(event);

        if (!event.defaultPrevented) context.copy();
      }}
    >
      {context.copyState === "copied" ? (
        <IconCheck className="size-4" aria-hidden="true" />
      ) : (
        <IconCopy className="size-4" aria-hidden="true" />
      )}
      {COPY_BUTTON_LABELS[context.copyState]}
    </Button>
  );
}

interface CodeBlockContentProps extends React.ComponentProps<"pre"> {
  showLineNumbers?: boolean;
}

interface CodeLineProps {
  line: string;
  number: number;
  numbered: boolean;
  markers: boolean;
  change?: "added" | "removed";
  highlighted: boolean;
  wrap: boolean;
  tokens?: CodeToken[];
  dark: boolean;
  revealFrom: number;
  generation: number;
}

function renderCodeLineTokens(
  line: string,
  tokens: CodeToken[] | undefined,
  dark: boolean,
  from: number,
  to: number,
) {
  if (!tokens) return line.slice(from, to);
  let offset = 0;

  return tokens.map((token) => {
    const start = offset;
    offset += token.content.length;

    if (offset <= from || start >= to) return null;

    return (
      <span
        data-slot="code-block-token"
        key={start}
        style={{ color: dark ? token.dark : token.light }}
      >
        {token.content.slice(
          Math.max(0, from - start),
          Math.min(token.content.length, to - start),
        )}
      </span>
    );
  });
}

function renderCodeLineContent(
  line: string,
  tokens: CodeToken[] | undefined,
  dark: boolean,
  wrap: boolean,
  revealFrom: number,
  generation: number,
) {
  return (
    <span
      data-slot="code-block-line-content"
      className={cn(
        "min-w-0 flex-1",
        wrap ? "whitespace-pre-wrap wrap-anywhere" : "whitespace-pre",
      )}
    >
      {revealFrom >= 0 ? (
        <>
          {renderCodeLineTokens(line, tokens, dark, 0, revealFrom)}
          <span
            key={generation}
            data-slot="code-block-stream-reveal"
            className="motion-safe:animate-in motion-safe:fade-in-0 duration-200"
          >
            {renderCodeLineTokens(line, tokens, dark, revealFrom, line.length)}
          </span>
        </>
      ) : (
        renderCodeLineTokens(line, tokens, dark, 0, line.length)
      )}
    </span>
  );
}

const CodeLine = React.memo(function CodeLine({
  line,
  number,
  numbered,
  markers,
  change,
  highlighted,
  wrap,
  tokens,
  dark,
  revealFrom,
  generation,
}: CodeLineProps) {
  return (
    <span
      data-slot="code-block-line"
      data-highlighted={highlighted || undefined}
      data-change={change}
      className={cn(
        "flex min-w-0 min-h-[1.6em]",
        change ? LINE_CHANGE_BG[change] : highlighted && "bg-info/10",
      )}
    >
      {numbered && (
        <span
          data-slot="code-block-line-number"
          aria-hidden="true"
          className="me-4 w-8 shrink-0 select-none text-end text-muted-foreground tabular-nums"
        >
          {number}
        </span>
      )}
      {markers && (
        <span
          data-slot="code-block-change-marker"
          aria-hidden="true"
          className="me-2 w-3 shrink-0 select-none"
        >
          {change ? LINE_CHANGE_MARKERS[change] : " "}
        </span>
      )}
      {change && (
        <span className="sr-only">
          {change === "removed" ? "Removed" : "Added"} line {number}:{" "}
        </span>
      )}
      {renderCodeLineContent(line, tokens, dark, wrap, revealFrom, generation)}
      <span
        data-slot="code-block-line-ending"
        aria-hidden="true"
        className="sr-only"
      >
        {"\n"}
      </span>
    </span>
  );
});

function useCodeBlockHighlighting(
  language: string,
  syntaxHighlight: boolean,
  visible: boolean,
  value: string,
) {
  const [highlighter, setHighlighter] = React.useState<{
    language: string;
    instance: Awaited<NonNullable<ReturnType<typeof loadCodeHighlighter>>>;
  } | null>(null);

  const cache = React.useMemo<CodeTokenCache>(
    () => ({ language, prefix: "", lines: [] }),
    [language],
  );

  const tokenizable = syntaxHighlight && visible && value.length <= 100_000;

  React.useEffect(() => {
    if (!tokenizable) return;
    let cancelled = false;
    const loading = loadCodeHighlighter(language);

    if (loading)
      void loading
        .then((instance) => {
          if (!cancelled) setHighlighter({ language, instance });
        })
        .catch(() => {
          if (!cancelled) setHighlighter(null);
        });

    return () => {
      cancelled = true;
    };
  }, [language, tokenizable]);

  return React.useMemo(() => {
    if (!highlighter || highlighter.language !== language || !tokenizable)
      return undefined;

    try {
      return tokenizeCode(highlighter.instance, value, language, cache);
    } catch {
      return undefined;
    }
  }, [highlighter, tokenizable, value, language, cache]);
}

function shouldRevealCodeLine(
  context: CodeBlockContextValue,
  visible: boolean,
  reducedMotion: boolean,
  received: { from: number; generation: number },
  offset: number,
  index: number,
  lineCount: number,
) {
  return (
    context.streaming &&
    !context.updatesPaused &&
    visible &&
    !reducedMotion &&
    received.from >= 0 &&
    offset > received.from &&
    index >= lineCount - 4
  );
}

function renderCodeBlockLines(
  context: CodeBlockContextValue,
  value: string,
  numbered: boolean,
  visible: boolean,
  reducedMotion: boolean,
  received: { value: string; from: number; generation: number },
  colored: CodeToken[][] | undefined,
) {
  const lines = value.split("\n");
  const additions = context.addedLines;
  const removals = context.removedLines;
  const highlights = context.highlightLines;
  const first = context.startLine;
  let offset = 0;

  return (
    <code
      data-slot="code-block-code"
      data-language={context.language}
      className={cn("block", context.wordWrap === "bounded" && "max-w-[80ch]")}
    >
      {value ? (
        lines.map((line, index) => {
          const start = offset;
          const lineNumber = first + index;
          offset += line.length + 1;

          let change: "added" | "removed" | undefined;

          if (removals.includes(lineNumber)) change = "removed";
          else if (additions.includes(lineNumber)) change = "added";

          const reveal = shouldRevealCodeLine(
            context,
            visible,
            reducedMotion,
            received,
            offset,
            index,
            lines.length,
          );

          return (
            <CodeLine
              key={lineNumber}
              line={line}
              number={lineNumber}
              numbered={numbered}
              markers={additions.length > 0 || removals.length > 0}
              change={change}
              highlighted={highlights.includes(lineNumber)}
              wrap={context.wordWrap !== "off"}
              tokens={colored?.[index]}
              dark={context.darkCode}
              revealFrom={reveal ? Math.max(0, received.from - start) : -1}
              generation={reveal ? received.generation : 0}
            />
          );
        })
      ) : (
        <span data-slot="code-block-empty" className="text-muted-foreground">
          {context.loading ? "Waiting for code…" : "No code to display"}
        </span>
      )}
    </code>
  );
}

function useStreamingReveal(value: string, streaming: boolean) {
  const [received, setReceived] = React.useState({
    value,
    from: -1,
    generation: 0,
  });

  if (received.value !== value) {
    setReceived({
      value,
      from:
        streaming && value.startsWith(received.value)
          ? received.value.length
          : -1,
      generation: received.generation + 1,
    });
  }

  return received;
}

function CodeBlockContent({
  showLineNumbers,
  className,
  style,
  onScroll,
  ref,
  ...props
}: CodeBlockContentProps) {
  const context = useCodeContext();
  const [element, setElement] = React.useState<HTMLPreElement | null>(null);
  const visible = useEditorVisible(element, false);
  const reducedMotion = useReducedMotion();
  const value = context.code;
  const received = useStreamingReveal(value, context.streaming);

  const colored = useCodeBlockHighlighting(
    context.language,
    context.syntaxHighlight,
    visible,
    value,
  );

  const setViewport = React.useCallback(
    (node: HTMLPreElement | null) => {
      setElement(node);

      if (isFunctionProp(ref)) return ref(node);

      if (ref) ref.current = node;
    },
    [ref],
  );

  return (
    <pre
      data-slot="code-block-content"
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- The bounded scroll region is keyboard focusable so users can scroll and select its content without a pointer.
      tabIndex={0}
      aria-label={
        context.filename
          ? `Code in ${context.filename}`
          : `${context.language} code`
      }
      aria-live="off"
      className={cn(
        "min-h-full min-w-0 overflow-auto p-4 leading-[1.6] outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
        className,
      )}
      style={{
        fontSize: context.fontSize,
        fontFamily: context.fontFamily,
        tabSize: 2,
        ...style,
      }}
      {...props}
      ref={setViewport}
      onScroll={(event) => {
        onScroll?.(event);
        context.onScroll(event.currentTarget);
      }}
    >
      {renderCodeBlockLines(
        context,
        value,
        showLineNumbers ?? context.showLineNumbers,
        visible,
        reducedMotion,
        received,
        colored,
      )}
    </pre>
  );
}

function CodeBlockTabs(props: React.ComponentProps<typeof Tabs>) {
  return <Tabs data-slot="code-block-tabs" variant="underline" {...props} />;
}

function CodeBlockTabsList({
  className,
  ...props
}: React.ComponentProps<typeof TabsList>) {
  return (
    <TabsList
      data-slot="code-block-tabs-list"
      variant="underline"
      scrollable
      className={cn("max-w-full", className)}
      {...props}
    />
  );
}

function CodeBlockTabsTrigger({
  className,
  ...props
}: React.ComponentProps<typeof TabsTrigger>) {
  return (
    <TabsTrigger
      data-slot="code-block-tabs-trigger"
      className={cn("font-mono text-xs", className)}
      {...props}
    />
  );
}

function CodeBlockTabsContent(props: React.ComponentProps<typeof TabsContent>) {
  return (
    <TabsContent
      data-slot="code-block-tabs-content"
      animation="none"
      keepMounted
      {...props}
    />
  );
}

interface CodeBlockFile {
  value: string;
  filename: string;
  code: string;
  language?: string;
  copyValue?: string;
  highlightLines?: number[];
  addedLines?: number[];
  removedLines?: number[];
}

interface KiraCodeBlockProps extends Omit<CodeBlockProps, "children"> {
  files?: CodeBlockFile[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  onFileChange?: (value: string, code: string) => void;
}

function KiraCodeBlockFiles({
  files,
  drafts,
  setDrafts,
  onFileChange,
  onChange,
  codeBlockProps,
}: {
  files: CodeBlockFile[];
  drafts: Record<string, { source: string; value: string }>;
  setDrafts: React.Dispatch<
    React.SetStateAction<Record<string, { source: string; value: string }>>
  >;
  onFileChange?: (value: string, code: string) => void;
  onChange?: (value: string) => void;
  codeBlockProps: Omit<CodeBlockProps, "children">;
}) {
  return files.length ? (
    <>
      <CodeBlockTabsList aria-label="Code files">
        {files.map((file) => (
          <CodeBlockTabsTrigger key={file.value} value={file.value}>
            {file.filename}
          </CodeBlockTabsTrigger>
        ))}
      </CodeBlockTabsList>
      {files.map((file) => {
        const draft = drafts[file.value];
        const code = draft?.source === file.code ? draft.value : file.code;

        return (
          <CodeBlockTabsContent key={file.value} value={file.value}>
            <CodeBlock
              {...codeBlockProps}
              code={code}
              filename={file.filename}
              language={file.language ?? codeBlockProps.language}
              copyValue={file.copyValue ?? codeBlockProps.copyValue}
              highlightLines={
                file.highlightLines ?? codeBlockProps.highlightLines
              }
              addedLines={file.addedLines ?? codeBlockProps.addedLines}
              removedLines={file.removedLines ?? codeBlockProps.removedLines}
              onChange={(next) => {
                setDrafts((previous) => ({
                  ...previous,
                  [file.value]: { source: file.code, value: next },
                }));
                onFileChange?.(file.value, next);
                onChange?.(next);
              }}
            />
          </CodeBlockTabsContent>
        );
      })}
    </>
  ) : (
    <CodeBlock code="" filename="Files" showCopy={false} />
  );
}

function KiraCodeBlock({
  files,
  value,
  defaultValue,
  onValueChange,
  onFileChange,
  onChange,
  className,
  style,
  id,
  ref,
  render,
  ...props
}: KiraCodeBlockProps) {
  const [selected, setSelected] = React.useState(
    defaultValue ?? files?.[0]?.value ?? "",
  );

  const [drafts, setDrafts] = React.useState<
    Record<string, { source: string; value: string }>
  >({});

  if (!files)
    return (
      <CodeBlock
        {...props}
        id={id}
        ref={ref}
        render={render}
        className={className}
        style={style}
        onChange={onChange}
      />
    );

  const candidate = value ?? selected;

  const active = files.some((file) => file.value === candidate)
    ? candidate
    : (files[0]?.value ?? "");

  return (
    <CodeBlockTabs
      id={id}
      ref={ref}
      value={active}
      className={cn("min-w-0 space-y-2", className)}
      style={style}
      onValueChange={(next) => {
        if (isStringProp(next)) {
          setSelected(next);
          onValueChange?.(next);
        }
      }}
    >
      <KiraCodeBlockFiles
        files={files}
        drafts={drafts}
        setDrafts={setDrafts}
        onFileChange={onFileChange}
        onChange={onChange}
        codeBlockProps={props}
      />
    </CodeBlockTabs>
  );
}

export {
  CodeBlock,
  CodeBlockHeader,
  CodeBlockTitle,
  CodeBlockActions,
  CodeBlockCopyButton,
  CodeBlockContent,
  CodeBlockTabs,
  CodeBlockTabsList,
  CodeBlockTabsTrigger,
  CodeBlockTabsContent,
  KiraCodeBlock,
  codeBlockVariants,
};

export type {
  CodeBlockProps,
  CodeBlockCopyButtonProps,
  CodeBlockContentProps,
  KiraCodeBlockProps,
  CodeBlockFile,
  MonacoTheme,
};
