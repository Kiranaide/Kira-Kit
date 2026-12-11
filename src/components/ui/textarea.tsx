import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { IconX } from "@tabler/icons-react";
import { cn } from "cn";
import { useReducedMotion } from "@/hooks/use-reduced-motion";

const textareaVariants = cva(
  [
    "border-input dark:bg-input/30 focus-visible:border-ring focus-visible:ring-ring",
    "aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40",
    "aria-invalid:border-destructive dark:aria-invalid:border-destructive/50",
    "disabled:bg-input/50 dark:disabled:bg-input/80",
    "rounded-lg border bg-transparent transition-colors",
    "focus-visible:ring-[3px] aria-invalid:ring-[3px]",
    "placeholder:text-muted-foreground",
    "flex w-full outline-none",
    "disabled:cursor-not-allowed disabled:opacity-50",
  ],
  {
    variants: {
      size: {
        sm: "px-3 py-1.5 text-xs min-h-12",
        default: "px-4 py-2 text-base md:text-sm min-h-16",
        lg: "px-5 py-2.5 text-base min-h-20",
        xl: "px-5 py-3 text-base min-h-24",
      },
      resize: {
        none: "resize-none",
        vertical: "resize-y",
        horizontal: "resize-x",
        both: "resize",
      },
    },
    defaultVariants: {
      size: "default",
      resize: "none",
    },
  },
);

interface TextareaProps
  extends
    Omit<React.ComponentProps<"textarea">, "size">,
    VariantProps<typeof textareaVariants> {
  minRows?: number;
  maxRows?: number;
  autoSize?: boolean;
}

const TEXTAREA_SIZE_METRICS = {
  sm: {
    lineHeight: 20,
    paddingY: 12,
    clearPadding: "pr-10",
    clearInset: "right-3",
  },
  default: {
    lineHeight: 24,
    paddingY: 16,
    clearPadding: "pr-11",
    clearInset: "right-4",
  },
  lg: {
    lineHeight: 28,
    paddingY: 20,
    clearPadding: "pr-12",
    clearInset: "right-5",
  },
  xl: {
    lineHeight: 24,
    paddingY: 24,
    clearPadding: "pr-12",
    clearInset: "right-5",
  },
} as const;

function Textarea({
  className,
  size,
  resize,
  minRows,
  maxRows,
  autoSize = true,
  style,
  ref,
  ...props
}: TextareaProps & { ref?: React.Ref<HTMLTextAreaElement> }) {
  const metricsKey = size ?? "default";

  const { lineHeight, paddingY } = Object.hasOwn(
    TEXTAREA_SIZE_METRICS,
    metricsKey,
  )
    ? TEXTAREA_SIZE_METRICS[metricsKey]
    : TEXTAREA_SIZE_METRICS.default;

  const minHeight = minRows ? minRows * lineHeight + paddingY : undefined;
  const maxHeight = maxRows ? maxRows * lineHeight + paddingY : undefined;

  return (
    <textarea
      ref={ref}
      data-slot="textarea"
      className={cn(
        textareaVariants({ size, resize }),
        { "field-sizing-content": autoSize },
        { "overflow-auto": maxRows },
        className,
      )}
      style={{
        ...style,
        minHeight: minHeight ? `${minHeight}px` : undefined,
        maxHeight: maxHeight ? `${maxHeight}px` : undefined,
      }}
      {...props}
    />
  );
}

interface TextareaWithCounterProps extends TextareaProps {
  maxLength: number;
  warningThreshold?: number;
  showRemaining?: boolean;
  /** Enforce a hard cap (silent truncation) instead of allowing over-limit. */
  hardLimit?: boolean;
  renderCounter?: (props: {
    current: number;
    max: number;
    remaining: number;
    isWarning: boolean;
    isError: boolean;
  }) => React.ReactNode;
  wrapperClassName?: string;
}

function TextareaWithCounter({
  maxLength,
  warningThreshold = 0.8,
  showRemaining = false,
  hardLimit = false,
  renderCounter,
  wrapperClassName,
  value,
  defaultValue,
  onChange,
  id,
  "aria-describedby": ariaDescribedBy,
  ...props
}: TextareaWithCounterProps) {
  const state = useTextareaWithCounterState({
    maxLength,
    warningThreshold,
    value,
    defaultValue,
    onChange,
    id,
    "aria-describedby": ariaDescribedBy,
  });

  let counterContent: React.ReactNode;

  if (renderCounter) {
    counterContent = renderCounter({
      current: state.currentLength,
      max: maxLength,
      remaining: state.remaining,
      isWarning: state.isWarning,
      isError: state.isError,
    });
  } else if (showRemaining) {
    counterContent = `${state.remaining} remaining`;
  } else {
    counterContent = `${state.currentLength}/${maxLength}`;
  }

  return (
    <div className={cn("relative", wrapperClassName)}>
      <span id={state.hintId} className="sr-only">
        You can enter up to {maxLength} characters.
      </span>
      <Textarea
        id={state.textareaId}
        value={state.isControlled ? value : state.internalValue}
        onChange={state.handleChange}
        maxLength={hardLimit ? maxLength : undefined}
        aria-invalid={state.isError || undefined}
        aria-describedby={state.combinedAriaDescribedBy}
        {...props}
      />
      {/* Visible counter — hidden from SRs (the live node speaks instead). */}
      <div
        aria-hidden="true"
        className={cn(
          "mt-1.5 text-xs text-right tabular-nums",
          { "transition-colors": !state.reduced },
          { "animate-shake": state.isError && !state.reduced },
          counterTone(state.isError, state.isWarning),
        )}
      >
        {counterContent}
      </div>
      {/* Debounced sr-only live region. */}
      <output
        id={state.liveId}
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      >
        {state.announce}
      </output>
    </div>
  );
}

interface KiraTextareaProps extends Omit<TextareaProps, "onSubmit"> {
  label?: string;
  description?: string;
  error?: string;
  maxLength?: number;
  showCount?: boolean;
  showRemaining?: boolean;
  warningThreshold?: number;
  hardLimit?: boolean;
  clearable?: boolean;
  /** Fires on the submit combo; receives the trimmed value. */
  onSubmit?: (value: string) => void;
  submitOn?: "enter" | "mod-enter";
  /** Inline validation (§3.5): return an error message or `null` when valid.
   *  When provided, it replaces the `error` prop's static message once
   *  validation has run at least once. */
  validate?: (value: string) => string | null;
  /** When validation runs. Defaults to `"onBlur"` (§3.5: validate on blur,
   *  not per keystroke). `onChange` revalidates after the first run. */
  validationMode?: "onBlur" | "onChange";
  wrapperClassName?: string;
}

// oxlint-disable-next-line eslint/max-lines-per-function, eslint/complexity -- Pure JSX presentation keeps these related slots and accessibility attributes together.
function KiraTextarea({
  label,
  description,
  error,
  maxLength,
  showCount = false,
  showRemaining = false,
  warningThreshold,
  hardLimit,
  clearable = false,
  onSubmit,
  submitOn = "mod-enter",
  validate,
  validationMode = "onBlur",
  wrapperClassName,
  id,
  value,
  defaultValue,
  onChange,
  onKeyDown,
  onBlur,
  enterKeyHint = "enter",
  "aria-describedby": ariaDescribedBy,
  disabled,
  ...props
}: KiraTextareaProps) {
  const ref = React.useRef<HTMLTextAreaElement>(null);

  const state = useKiraTextareaState({
    ref,
    description,
    error,
    maxLength,
    warningThreshold,
    onSubmit,
    submitOn,
    validate,
    validationMode,
    id,
    value,
    defaultValue,
    onChange,
    onKeyDown,
    onBlur,
    "aria-describedby": ariaDescribedBy,
  });

  const showCounter = maxLength != null && (showCount || showRemaining);

  const metrics = TEXTAREA_SIZE_METRICS[props.size || "default"];

  return (
    // kira-kit-ignore spacing-scale: textarea label/description stack uses the optical header gap
    <div className={cn("flex flex-col gap-1.5", wrapperClassName)}>
      {label && (
        <label
          htmlFor={state.textareaId}
          className="text-sm font-medium leading-none"
        >
          {label}
        </label>
      )}
      {description && (
        <p id={state.descId} className="text-sm text-muted-foreground">
          {description}
        </p>
      )}
      {state.hintId && (
        <span id={state.hintId} className="sr-only">
          You can enter up to {maxLength} characters.
        </span>
      )}
      <div className="relative">
        <Textarea
          ref={ref}
          id={state.textareaId}
          value={state.isControlled ? value : state.internalValue}
          onChange={state.handleChange}
          onBlur={state.handleBlur}
          onKeyDown={state.handleKeyDown}
          enterKeyHint={enterKeyHint}
          maxLength={hardLimit ? maxLength : undefined}
          aria-invalid={
            state.isError || !!error || !!state.validateMessage || undefined
          }
          aria-describedby={state.describedBy}
          disabled={disabled}
          className={cn(
            clearable && state.currentLength > 0 && metrics?.clearPadding,
          )}
          {...props}
        />
        {clearable && state.currentLength > 0 && !disabled && (
          <button
            type="button"
            aria-label="Clear"
            // preventDefault on mousedown so the textarea keeps focus.
            onMouseDown={(e) => e.preventDefault()}
            onClick={state.clear}
            className={cn(
              "absolute top-2 grid size-6 place-items-center rounded text-muted-foreground",
              metrics?.clearInset,
              "hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              { "transition-colors": !state.reduced },
            )}
          >
            <IconX className="size-4" />
          </button>
        )}
      </div>
      {showCounter && (
        <div
          aria-hidden="true"
          className={cn(
            "text-xs text-right tabular-nums",
            { "transition-colors": !state.reduced },
            { "animate-shake": state.isError && !state.reduced },
            counterTone(state.isError, state.isWarning),
          )}
        >
          {showRemaining
            ? `${state.remaining} remaining`
            : `${state.currentLength}/${maxLength}`}
        </div>
      )}
      {showCounter && (
        <output aria-live="polite" aria-atomic="true" className="sr-only">
          {state.announce}
        </output>
      )}
      {(state.validateMessage ?? error) && (
        <p id={state.errId} role="alert" className="text-sm text-destructive">
          {state.validateMessage ?? error}
        </p>
      )}
    </div>
  );
}

export { Textarea, TextareaWithCounter, KiraTextarea, textareaVariants };

export type { TextareaProps, TextareaWithCounterProps, KiraTextareaProps };

function counterTone(isError: boolean, isWarning: boolean) {
  if (isError) return "text-destructive";

  if (isWarning) return "text-warning dark:text-warning";

  return "text-muted-foreground";
}

function useTextareaWithCounterState({
  maxLength,
  warningThreshold,
  value,
  defaultValue,
  onChange,
  id,
  "aria-describedby": ariaDescribedBy,
}: Pick<
  TextareaWithCounterProps,
  | "maxLength"
  | "warningThreshold"
  | "value"
  | "defaultValue"
  | "onChange"
  | "id"
  | "aria-describedby"
> & { warningThreshold: number }) {
  const reduced = useReducedMotion();

  // SAFETY: `defaultValue` on a textarea is string | number | readonly
  // string[] per React types; the DOM value of a textarea is always a string.
  const [internalValue, setInternalValue] = React.useState(
    (defaultValue as string) ?? "",
  );

  const isControlled = value !== undefined;
  const currentValue = isControlled ? String(value) : internalValue;
  const currentLength = currentValue.length;
  const remaining = maxLength - currentLength;

  const isWarning =
    currentLength >= maxLength * warningThreshold && remaining >= 0;

  const isError = currentLength > maxLength;

  const generatedId = React.useId();
  const textareaId = id ?? generatedId;
  const hintId = `${generatedId}-hint`;
  const liveId = `${generatedId}-live`;

  const combinedAriaDescribedBy = [ariaDescribedBy, hintId]
    .filter(Boolean)
    .join(" ");

  // Debounced live announcement: setState in a timer callback (not effect body).
  const [announce, setAnnounce] = React.useState("");

  React.useEffect(() => {
    const t = setTimeout(() => {
      setAnnounce(
        remaining >= 0
          ? `${remaining} characters remaining`
          : `${Math.abs(remaining)} characters over limit`,
      );
    }, 400);

    return () => clearTimeout(t);
  }, [remaining]);

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    if (!isControlled) setInternalValue(e.target.value);
    onChange?.(e);
  };

  return {
    reduced,
    isControlled,
    internalValue,
    currentLength,
    remaining,
    isWarning,
    isError,
    textareaId,
    hintId,
    liveId,
    combinedAriaDescribedBy,
    announce,
    handleChange,
  };
}

type KiraTextareaStateInput = Pick<
  KiraTextareaProps,
  | "value"
  | "defaultValue"
  | "id"
  | "description"
  | "error"
  | "validate"
  | "maxLength"
  | "warningThreshold"
  | "onChange"
  | "onBlur"
  | "onKeyDown"
  | "onSubmit"
  | "aria-describedby"
> & {
  ref: React.RefObject<HTMLTextAreaElement | null>;
  validationMode: "onBlur" | "onChange";
  submitOn: "enter" | "mod-enter";
};

function useKiraTextareaState({
  ref,
  value,
  defaultValue,
  id,
  description,
  error,
  validate,
  validationMode,
  maxLength,
  warningThreshold,
  onChange,
  onBlur,
  onKeyDown,
  onSubmit,
  submitOn,
  "aria-describedby": ariaDescribedBy,
}: KiraTextareaStateInput) {
  const reduced = useReducedMotion();
  const editing = useTextareaValue(value, defaultValue);
  const { currentValue, setValue } = editing;

  const ids = useTextareaDescriptionIds({
    id,
    description,
    error,
    validate,
    maxLength,
    "aria-describedby": ariaDescribedBy,
  });

  const validation = useTextareaValidation({
    validate,
    validationMode,
    currentValue,
    setValue,
    onChange,
    onBlur,
  });

  const counter = useTextareaCounter({
    currentValue,
    maxLength,
    warningThreshold,
  });

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    onKeyDown?.(event);

    if (!onSubmit || event.nativeEvent.isComposing) return; // guard IME

    const combo =
      submitOn === "enter"
        ? event.key === "Enter" && !event.shiftKey
        : event.key === "Enter" && (event.metaKey || event.ctrlKey);

    if (!combo) return;

    const trimmed = currentValue.trim();

    if (!trimmed) return;

    event.preventDefault();
    onSubmit(trimmed);
  };

  const clear = () => {
    setValue("");

    // Notify controlled callers via a synthetic-ish change on the ref.
    if (ref.current) {
      const setter = Object.getOwnPropertyDescriptor(
        window.HTMLTextAreaElement.prototype,
        "value",
      )?.set;

      setter?.call(ref.current, "");
      ref.current.dispatchEvent(new Event("input", { bubbles: true }));
      ref.current.focus();
    }
  };

  return {
    reduced,
    ...ids,
    ...editing,
    ...validation,
    ...counter,
    handleKeyDown,
    clear,
  };
}

function useTextareaDescriptionIds({
  id,
  description,
  error,
  validate,
  maxLength,
  "aria-describedby": ariaDescribedBy,
}: Pick<
  KiraTextareaProps,
  "id" | "description" | "error" | "validate" | "maxLength" | "aria-describedby"
>) {
  const generatedId = React.useId();
  const textareaId = id ?? generatedId;
  const descId = description ? `${generatedId}-desc` : undefined;
  const errId = error || validate ? `${generatedId}-err` : undefined;
  const hintId = maxLength ? `${generatedId}-hint` : undefined;

  const describedBy =
    [ariaDescribedBy, descId, errId, hintId].filter(Boolean).join(" ") ||
    undefined;

  return { textareaId, descId, errId, hintId, describedBy };
}

function useTextareaValue(
  value: KiraTextareaProps["value"],
  defaultValue: KiraTextareaProps["defaultValue"],
) {
  // SAFETY: native textarea defaults are serialized to text by the DOM.
  const [internalValue, setInternalValue] = React.useState(
    (defaultValue as string) ?? "",
  );

  const isControlled = value !== undefined;
  const currentValue = isControlled ? String(value) : internalValue;

  const setValue = (next: string) => {
    if (!isControlled) setInternalValue(next);
  };

  return { internalValue, isControlled, currentValue, setValue };
}

function useTextareaValidation({
  validate,
  validationMode,
  currentValue,
  setValue,
  onChange,
  onBlur,
}: {
  validate: KiraTextareaProps["validate"];
  validationMode: "onBlur" | "onChange";
  currentValue: string;
  setValue: (next: string) => void;
  onChange: KiraTextareaProps["onChange"];
  onBlur: KiraTextareaProps["onBlur"];
}) {
  // undefined is untouched; null is validated and valid.
  const [validateMessage, setValidateMessage] = React.useState<
    string | null | undefined
  >(undefined);

  const runValidation = (next: string) =>
    setValidateMessage(validate ? validate(next) : null);

  const handleChange = (event: React.ChangeEvent<HTMLTextAreaElement>) => {
    setValue(event.target.value);

    if (
      validate &&
      validationMode === "onChange" &&
      validateMessage !== undefined
    ) {
      runValidation(event.target.value);
    }

    onChange?.(event);
  };

  const handleBlur = (event: React.FocusEvent<HTMLTextAreaElement>) => {
    if (validate) runValidation(currentValue);
    onBlur?.(event);
  };

  return { validateMessage, handleChange, handleBlur };
}

function useTextareaCounter({
  currentValue,
  maxLength,
  warningThreshold,
}: {
  currentValue: string;
  maxLength: KiraTextareaProps["maxLength"];
  warningThreshold: KiraTextareaProps["warningThreshold"];
}) {
  const currentLength = currentValue.length;
  const remaining = maxLength ? maxLength - currentLength : 0;

  const isWarning =
    maxLength != null &&
    currentLength >= maxLength * (warningThreshold ?? 0.8) &&
    remaining >= 0;

  const isError = maxLength != null && currentLength > maxLength;

  // Debounced sr-only announce for the counter.
  const [announce, setAnnounce] = React.useState("");

  React.useEffect(() => {
    if (maxLength == null) return;

    const t = setTimeout(() => {
      setAnnounce(
        remaining >= 0
          ? `${remaining} characters remaining`
          : `${Math.abs(remaining)} characters over limit`,
      );
    }, 400);

    return () => clearTimeout(t);
  }, [remaining, maxLength]);

  return {
    isError,
    currentLength,
    isWarning,
    remaining,
    announce,
  };
}
