import * as React from "react";
import { Input as InputPrimitive } from "@base-ui/react/input";
import { NumberField } from "@base-ui/react/number-field";
import { Meter } from "@base-ui/react/meter";
import { Combobox } from "@base-ui/react/combobox";
import { cn } from "cn";
import { cva, type VariantProps } from "class-variance-authority";
import {
  IconMinus,
  IconPlus,
  IconLoader2,
  IconSearch,
  IconX,
  IconCopy,
  IconCheck,
  IconEye,
  IconEyeOff,
} from "@tabler/icons-react";
import { useReducedMotion } from "@/hooks/use-reduced-motion";

const inputVariants = cva(
  "dark:bg-input/30 border-input focus-visible:border-ring focus-visible:ring-ring aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive/50 disabled:bg-input/50 dark:disabled:bg-input/80 rounded-lg border bg-transparent file:inline-flex file:cursor-pointer file:items-center file:justify-center file:rounded-md file:border file:border-border dark:file:border-input file:bg-muted dark:file:bg-input/50 file:font-medium file:text-foreground hover:file:bg-accent hover:file:text-accent-foreground dark:hover:file:bg-input/70 hover:file:border-ring/50 focus-visible:ring-[3px] aria-invalid:ring-[3px] placeholder:text-muted-foreground w-full min-w-0 outline-none disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
  {
    variants: {
      size: {
        xs: "h-7 px-2 py-0.5 text-xs file:me-2 file:h-5 file:px-2 file:text-xs",
        sm: "h-8 px-3 py-1 text-xs file:me-2 file:h-6 file:px-2 file:text-xs",
        default:
          "h-9 px-4 py-1 text-base md:text-sm file:me-3 file:h-7 file:px-3 file:text-xs",
        lg: "h-10 px-5 py-1.5 text-base md:text-sm file:me-3 file:h-8 file:px-3 file:text-sm",
        xl: "h-11 px-5 py-2 text-base file:me-3 file:h-8 file:px-4 file:text-sm",
      },
    },
    defaultVariants: {
      size: "default",
    },
  },
);

const inputShellVariants = cva(
  "dark:bg-input/30 border-input has-[>input:autofill:not(:disabled)]:bg-accent/40 dark:has-[>input:autofill:not(:disabled)]:bg-accent/30 has-[>input:-webkit-autofill:not(:disabled)]:bg-accent/40 dark:has-[>input:-webkit-autofill:not(:disabled)]:bg-accent/30 has-[>input:focus-visible]:border-ring has-[>input:focus-visible]:ring-ring has-[>input:focus-visible]:ring-[3px] has-[>input[aria-invalid=true]]:ring-destructive/20 dark:has-[>input[aria-invalid=true]]:ring-destructive/40 has-[>input[aria-invalid=true]]:border-destructive dark:has-[>input[aria-invalid=true]]:border-destructive/50 has-[>input[aria-invalid=true]]:ring-[3px] has-[>input:disabled]:bg-input/50 dark:has-[>input:disabled]:bg-input/80 has-[>input:disabled]:pointer-events-none has-[>input:disabled]:cursor-not-allowed has-[>input:disabled]:opacity-50 relative flex w-full min-w-0 cursor-text items-center rounded-lg border bg-transparent outline-none",
  {
    variants: {
      size: {
        xs: "h-7 gap-2 text-xs",
        sm: "h-8 gap-2 text-xs",
        default: "h-9 gap-2 text-base md:text-sm",
        lg: "h-10 gap-3 text-base md:text-sm",
        xl: "h-11 gap-3 text-base",
      },
    },
    defaultVariants: {
      size: "default",
    },
  },
);

const transitionClasses = "transition-colors";

const ACTION_BUTTON_CLASSES =
  "flex size-6 shrink-0 items-center justify-center rounded-sm text-muted-foreground outline-none hover:bg-muted/60 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50";

const COUNTER_WARN_RATIO = 0.9;

interface CharacterCounterProps {
  currentLength: number;
  maxLength?: number;
  className?: string;
}

/**
 * Live n/max counter. Warn color near the limit, destructive at the limit.
 * Announced politely via aria-live.
 */
function CharacterCounter({
  currentLength,
  maxLength,
  className,
}: CharacterCounterProps) {
  const atLimit = maxLength !== undefined && currentLength >= maxLength;

  const nearLimit =
    maxLength !== undefined &&
    !atLimit &&
    currentLength >= Math.floor(COUNTER_WARN_RATIO * maxLength);

  return (
    <div
      className={cn(
        "text-right text-xs tabular-nums text-muted-foreground",
        className,
      )}
      aria-live="polite"
    >
      <span
        className={cn(
          { "text-warning": nearLimit },
          { "text-destructive": atLimit },
        )}
      >
        {currentLength}
      </span>
      {maxLength !== undefined && `/${maxLength}`}
    </div>
  );
}

interface InputProps
  extends
    Omit<InputPrimitive.Props, "prefix" | "size" | "className">,
    VariantProps<typeof inputVariants> {
  className?: string;
  prefix?: React.ReactNode;
  suffix?: React.ReactNode;
  size?: VariantProps<typeof inputVariants>["size"];
  showClear?: boolean;
  onClear?: () => void;
  showCopy?: boolean;
  onCopySuccess?: () => void;
  onCopyError?: (error: Error) => void;

  /** Show a live character counter (requires a controlled `value`). */
  showCount?: boolean;
}

type InputSize = NonNullable<VariantProps<typeof inputVariants>["size"]>;

// Outer inline padding on the flex shell (4px scale, RTL-safe logical sides).
// Leading/trailing addons pull slightly closer to the border for optical balance;
// size-6 action buttons already include 4px internal padding around their 16px icons.
const SHELL_START_PADDING = {
  xs: "ps-2",
  sm: "ps-3",
  default: "ps-4",
  lg: "ps-5",
  xl: "ps-5",
} as const;

const SHELL_PREFIX_START_PADDING = {
  xs: "ps-2",
  sm: "ps-3",
  default: "ps-3",
  lg: "ps-4",
  xl: "ps-4",
} as const;

const SHELL_END_PADDING = {
  xs: "pe-2",
  sm: "pe-3",
  default: "pe-4",
  lg: "pe-5",
  xl: "pe-5",
} as const;

const SHELL_SUFFIX_END_PADDING = {
  xs: "pe-2",
  sm: "pe-3",
  default: "pe-3",
  lg: "pe-4",
  xl: "pe-4",
} as const;

const SHELL_ACTION_END_PADDING = {
  xs: "has-[[data-slot=input-suffix]_button]:pe-1",
  sm: "has-[[data-slot=input-suffix]_button]:pe-2",
  default: "has-[[data-slot=input-suffix]_button]:pe-2",
  lg: "has-[[data-slot=input-suffix]_button]:pe-3",
  xl: "has-[[data-slot=input-suffix]_button]:pe-3",
} as const;

const SHELL_FILE_START_PADDING = {
  xs: "ps-1",
  sm: "ps-1",
  default: "ps-1",
  lg: "ps-2",
  xl: "ps-2",
} as const;

const INPUT_CONTROL_SIZE = {
  xs: "py-0.5",
  sm: "py-1",
  default: "py-1",
  lg: "py-1.5",
  xl: "py-2",
} as const;

const FILE_CONTROL_SIZE = {
  xs: "file:me-2 file:h-5 file:px-2 file:text-xs",
  sm: "file:me-2 file:h-6 file:px-2 file:text-xs",
  default: "file:me-3 file:h-7 file:px-3 file:text-xs",
  lg: "file:me-3 file:h-8 file:px-3 file:text-sm",
  xl: "file:me-3 file:h-8 file:px-4 file:text-sm",
} as const;

const FILE_INPUT_CLASSES =
  "h-auto cursor-pointer py-0 text-muted-foreground file:inline-flex file:cursor-pointer file:items-center file:justify-center file:rounded-md file:border file:border-border dark:file:border-input file:bg-muted dark:file:bg-input/50 file:font-medium file:text-foreground hover:file:bg-accent hover:file:text-accent-foreground dark:hover:file:bg-input/70 hover:file:border-ring/50";

// Self-contained autofill reset so registry consumers without the kit's base
// CSS still keep the inner <input> transparent under the tinted input-shell.
const INPUT_AUTOFILL_CLASSES =
  "autofill:bg-clip-text autofill:caret-foreground autofill:filter-none autofill:[-webkit-text-fill-color:var(--foreground)] autofill:[transition:background-color_1ms_600000s,color_1ms_600000s] [&:-webkit-autofill]:bg-clip-text [&:-webkit-autofill]:caret-foreground [&:-webkit-autofill]:[-webkit-text-fill-color:var(--foreground)] [&:-webkit-autofill]:[transition:background-color_1ms_600000s,color_1ms_600000s] forced-colors:autofill:bg-clip-border forced-colors:autofill:[-webkit-text-fill-color:FieldText] forced-colors:autofill:transition-none forced-colors:[&:-webkit-autofill]:bg-clip-border forced-colors:[&:-webkit-autofill]:[-webkit-text-fill-color:FieldText] forced-colors:[&:-webkit-autofill]:transition-none";

const ACTION_ICON_SIZE = {
  xs: "size-3",
  sm: "size-4",
  default: "size-4",
  lg: "size-4",
  xl: "size-4",
} as const;

const TAG_INPUT_MIN_HEIGHT = {
  xs: "min-h-7",
  sm: "min-h-8",
  default: "min-h-9",
  lg: "min-h-10",
  xl: "min-h-11",
} as const;

/** Clear + copy affordances rendered inside the trailing suffix slot. */
function InputActionButtons({
  showClearButton,
  showCopy,
  disabled,
  size,
  copied,
  reducedMotion,
  onClear,
  onCopy,
}: {
  showClearButton: boolean;
  showCopy?: boolean;
  disabled?: boolean;
  size: InputSize;
  copied: boolean;
  reducedMotion: boolean;
  onClear: () => void;
  onCopy: () => void;
}) {
  const iconSize = ACTION_ICON_SIZE[size] ?? ACTION_ICON_SIZE.default;

  const actionButtonClass = cn(
    ACTION_BUTTON_CLASSES,
    !reducedMotion && transitionClasses,
  );

  return (
    <>
      {showClearButton && (
        <button
          type="button"
          data-slot="input-clear"
          onMouseDown={(e) => e.preventDefault()}
          onClick={onClear}
          className={actionButtonClass}
          aria-label="Clear input"
        >
          <IconX className={iconSize} aria-hidden="true" />
        </button>
      )}
      {showCopy && (
        <button
          type="button"
          data-slot="input-copy"
          disabled={disabled}
          onClick={onCopy}
          className={actionButtonClass}
          aria-label={copied ? "Copied" : "Copy to clipboard"}
        >
          {copied ? (
            <IconCheck
              className={cn(iconSize, "text-success")}
              aria-hidden="true"
            />
          ) : (
            <IconCopy className={iconSize} aria-hidden="true" />
          )}
        </button>
      )}
    </>
  );
}

/** Clear through the native input event + copy-to-clipboard actions for Input. */
function useInputActions({
  inputRef,
  value,
  onClear,
  onCopySuccess,
  onCopyError,
}: {
  inputRef: React.RefObject<HTMLInputElement | null>;
  value: InputProps["value"];
  onClear?: () => void;
  onCopySuccess?: () => void;
  onCopyError?: (error: Error) => void;
}) {
  const [copied, setCopied] = React.useState(false);
  const copiedTimeoutRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    return () => {
      if (copiedTimeoutRef.current) {
        window.clearTimeout(copiedTimeoutRef.current);
        copiedTimeoutRef.current = null;
      }
    };
  }, []);

  const handleClear = () => {
    const input = inputRef.current;

    if (input) {
      // Bypass React's value tracker so it creates a real change event.
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      )?.set?.call(input, "");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    }

    onClear?.();
    input?.focus();
  };

  const handleCopy = async () => {
    const textToCopy = inputRef.current?.value ?? String(value ?? "");

    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      onCopySuccess?.();

      if (copiedTimeoutRef.current) {
        window.clearTimeout(copiedTimeoutRef.current);
      }

      copiedTimeoutRef.current = window.setTimeout(
        () => setCopied(false),
        2000,
      );
    } catch (error) {
      onCopyError?.(error instanceof Error ? error : new Error(String(error)));
    }
  };

  return { copied, handleClear, handleCopy };
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      className,
      prefix,
      suffix,
      size,
      showClear,
      onClear,
      showCopy,
      onCopySuccess,
      onCopyError,
      showCount,
      ...props
    },
    ref,
  ) => {
    const inputRef = React.useRef<HTMLInputElement>(null);
    const reducedMotion = useReducedMotion();
    const effectiveSize = size || "default";

    // SAFETY: inputRef is created above with HTMLInputElement type param; the
    // ref is only attached to the InputPrimitive rendered below.
    React.useImperativeHandle(ref, () => inputRef.current as HTMLInputElement);

    const { copied, handleClear, handleCopy } = useInputActions({
      inputRef,
      value: props.value,
      onClear,
      onCopySuccess,
      onCopyError,
    });

    const showClearButton = hasClearAffordance(
      props.value,
      showClear,
      props.disabled || props.readOnly,
    );

    const actionButtons =
      showClearButton || showCopy ? (
        <InputActionButtons
          showClearButton={showClearButton}
          showCopy={showCopy}
          disabled={props.disabled}
          size={effectiveSize}
          copied={copied}
          reducedMotion={reducedMotion}
          onClear={handleClear}
          onCopy={handleCopy}
        />
      ) : null;

    // Always render the flex shell: switching trees when showClear appears would
    // remount the <input> on first keystroke and drop focus mid-typing.
    const shell = (
      // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- Click-to-focus is pointer convenience for the already keyboard-focusable input; the shell may contain independent action buttons and must not become a nested button.
      <div
        data-slot="input-shell"
        dir={props.dir}
        onClick={(event) =>
          handleInputShellClick(event, inputRef, props.disabled)
        }
        className={resolveShellClassName({
          size: effectiveSize,
          reducedMotion,
          hasPrefix: Boolean(prefix),
          hasSuffix: Boolean(suffix || actionButtons),
          isFile: props.type === "file",
          className,
        })}
      >
        {renderPrefixContainer(prefix, effectiveSize)}
        {renderInputControl({ inputRef, effectiveSize, reducedMotion, props })}
        {renderSuffixContainer(suffix, actionButtons, effectiveSize)}
      </div>
    );

    if (!showCount) return shell;

    return (
      <div className="w-full">
        {shell}
        <CharacterCounter
          currentLength={String(props.value ?? "").length}
          maxLength={props.maxLength}
          className="mt-1"
        />
      </div>
    );
  },
);

/** Build the borderless flex-1 <input> element inside Input's shell. */
function renderInputControl({
  inputRef,
  effectiveSize,
  reducedMotion,
  props,
}: {
  inputRef: React.RefObject<HTMLInputElement | null>;
  effectiveSize: InputSize;
  reducedMotion: boolean;
  props: Omit<
    InputProps,
    | "className"
    | "prefix"
    | "suffix"
    | "size"
    | "showClear"
    | "onClear"
    | "showCopy"
    | "onCopySuccess"
    | "onCopyError"
    | "showCount"
  >;
}) {
  const isNumeric = props.type === "number";
  const isSearch = props.type === "search";
  const isFile = props.type === "file";

  return (
    <InputPrimitive
      ref={inputRef}
      data-slot="input"
      className={cn(
        "h-full w-full min-w-0 flex-1 bg-transparent text-inherit outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed",
        INPUT_AUTOFILL_CLASSES,
        isFile
          ? [
              FILE_INPUT_CLASSES,
              FILE_CONTROL_SIZE[effectiveSize],
              !reducedMotion && "file:transition-colors",
            ]
          : INPUT_CONTROL_SIZE[effectiveSize],
        {
          "[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none":
            isNumeric,
          "[&::-webkit-search-cancel-button]:appearance-none [&::-webkit-search-decoration]:appearance-none":
            isSearch,
        },
      )}
      {...props}
    />
  );
}

/** Whether the field currently holds a clearable value. */
function hasClearAffordance(
  value: React.ComponentProps<"input">["value"],
  showClear?: boolean,
  disabled?: boolean,
): boolean {
  if (!showClear || disabled) return false;

  return value !== undefined && value !== null && String(value).length > 0;
}

/** Leading flex addon slot before the input. */
function renderPrefixContainer(
  prefix: React.ReactNode,
  size: InputSize,
): React.ReactNode {
  return (
    prefix && (
      <div
        data-slot="input-prefix"
        className={cn(
          "flex shrink-0 items-center text-muted-foreground select-none",
          // Bare icons get the contract affordance size for consistent proportion.
          size === "xs"
            ? "[&_svg:not([class*='size-'])]:size-3"
            : "[&_svg:not([class*='size-'])]:size-4",
        )}
      >
        {prefix}
      </div>
    )
  );
}

/** Trailing flex addon slot after the input (user suffix + clear/copy actions). */
function renderSuffixContainer(
  suffix: React.ReactNode,
  actionButtons: React.ReactNode,
  size: InputSize,
): React.ReactNode {
  return (
    (suffix || actionButtons) && (
      <div
        data-slot="input-suffix"
        className={cn(
          "flex shrink-0 items-center gap-1 text-muted-foreground select-none",
          size === "xs"
            ? "[&_svg:not([class*='size-'])]:size-3"
            : "[&_svg:not([class*='size-'])]:size-4",
        )}
      >
        {suffix}
        {actionButtons}
      </div>
    )
  );
}

/** Focus the inner input when clicking empty shell padding or non-interactive addons. */
function handleInputShellClick(
  event: React.MouseEvent<HTMLDivElement>,
  inputRef: React.RefObject<HTMLInputElement | null>,
  disabled?: boolean,
) {
  if (
    disabled ||
    !(event.target instanceof Element) ||
    event.target.closest("button, a, input, select, textarea")
  ) {
    return;
  }

  inputRef.current?.focus();
}

/** Compute flex-shell classes including optical start/end padding for addons. */
function resolveShellClassName(params: {
  size: InputSize;
  reducedMotion: boolean;
  hasPrefix: boolean;
  hasSuffix: boolean;
  isFile: boolean;
  className?: string;
}): string {
  const { size, reducedMotion, hasPrefix, hasSuffix, isFile, className } =
    params;

  let startPadding: string = SHELL_START_PADDING[size];

  if (hasPrefix) {
    startPadding = SHELL_PREFIX_START_PADDING[size];
  } else if (isFile) {
    startPadding = SHELL_FILE_START_PADDING[size];
  }

  return cn(
    inputShellVariants({ size }),
    !reducedMotion && transitionClasses,
    isFile && "cursor-pointer",
    startPadding,
    hasSuffix
      ? [SHELL_SUFFIX_END_PADDING[size], SHELL_ACTION_END_PADDING[size]]
      : SHELL_END_PADDING[size],
    className,
  );
}

/** Shared inline loading spinner for SearchInput and InputWithSpinner. */
function renderLoadingSpinner(
  isLoading: boolean,
  iconSize: "size-3" | "size-4",
  reducedMotion: boolean,
): React.ReactNode {
  if (!isLoading) return undefined;

  return (
    <IconLoader2
      className={cn(
        iconSize,
        !reducedMotion && "animate-spin",
        "text-muted-foreground",
      )}
      aria-hidden="true"
    />
  );
}

Input.displayName = "Input";

interface NumericInputProps
  extends
    Omit<
      React.ComponentProps<"input">,
      | "type"
      | "onChange"
      | "value"
      | "defaultValue"
      | "size"
      | "min"
      | "max"
      | "step"
    >,
    VariantProps<typeof inputVariants> {
  /** `null` renders an empty field (Base UI NumberField semantics). */
  value?: number | null;
  /** Uncontrolled initial numeric value. */
  defaultValue?: number;
  /** Matches Base UI NumberField: `null` when the field is cleared. */
  onValueChange?: (value: number | null) => void;
  min?: number;
  max?: number;
  step?: number | "any";
  /** Step while Alt is held. @default 0.1 */
  smallStep?: number;
  /** Step while Shift is held. @default 10 */
  largeStep?: number;
  /** Allow typed text outside min/max without clamping (steppers still clamp). */
  allowOutOfRange?: boolean;
  /** Drag the input text horizontally to scrub the value. */
  scrub?: boolean;
  showButtons?: boolean;
}

const NUMERIC_GROUP_SHELL =
  "border-input dark:bg-input/30 has-[[data-slot=numeric-input]:focus-visible]:border-ring has-[[data-slot=numeric-input]:focus-visible]:ring-ring has-[[data-slot=numeric-input]:focus-visible]:ring-[3px] has-[[data-slot=numeric-input][aria-invalid=true]]:border-destructive dark:has-[[data-slot=numeric-input][aria-invalid=true]]:border-destructive/50 has-[[data-slot=numeric-input][aria-invalid=true]]:ring-destructive/20 dark:has-[[data-slot=numeric-input][aria-invalid=true]]:ring-destructive/40 has-[[data-slot=numeric-input][aria-invalid=true]]:ring-[3px] has-[[data-slot=numeric-input]:disabled]:bg-input/50 dark:has-[[data-slot=numeric-input]:disabled]:bg-input/80 has-[[data-slot=numeric-input]:disabled]:pointer-events-none has-[[data-slot=numeric-input]:disabled]:cursor-not-allowed has-[[data-slot=numeric-input]:disabled]:opacity-50 flex w-full min-w-0 items-center overflow-hidden rounded-lg border bg-transparent outline-none";

const NUMERIC_GROUP_SIZE = {
  xs: "h-7 text-xs",
  sm: "h-8 text-xs",
  default: "h-9 text-base md:text-sm",
  lg: "h-10 text-base md:text-sm",
  xl: "h-11 text-base",
} as const;

const NUMERIC_INPUT_PADDING = {
  xs: "px-2 py-0.5",
  sm: "px-3 py-1",
  default: "px-3 py-1",
  lg: "px-4 py-1.5",
  xl: "px-4 py-2",
} as const;

const STEPPER_WIDTH = {
  xs: "w-7",
  sm: "w-8",
  default: "w-9",
  lg: "w-10",
  xl: "w-11",
} as const;

const STEPPER_BUTTON_CLASSES =
  "flex h-full shrink-0 items-center justify-center bg-transparent text-muted-foreground outline-none hover:bg-muted/60 hover:text-foreground active:bg-muted dark:hover:bg-input/50 focus-visible:bg-muted/80 focus-visible:text-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50";

function NumericInput({
  value,
  defaultValue,
  onValueChange,
  min,
  max,
  step = 1,
  smallStep,
  largeStep,
  allowOutOfRange,
  scrub = false,
  showButtons = true,
  className,
  disabled,
  id,
  name,
  required,
  readOnly,
  size = "default",
  ...props
}: NumericInputProps) {
  const reducedMotion = useReducedMotion();
  const effectiveSize = size || "default";

  const input = (
    <NumberField.Input
      data-slot="numeric-input"
      className={cn(
        "h-full w-full min-w-0 flex-1 bg-transparent text-inherit tabular-nums outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none",
        NUMERIC_INPUT_PADDING[effectiveSize],
        { "text-center": showButtons },
      )}
      {...props}
    />
  );

  return (
    <NumberField.Root
      data-slot="numeric-input-root"
      id={id}
      name={name}
      required={required}
      readOnly={readOnly}
      value={value}
      defaultValue={defaultValue}
      onValueChange={(next) => onValueChange?.(next)}
      min={min}
      max={max}
      step={step}
      smallStep={smallStep}
      largeStep={largeStep}
      allowOutOfRange={allowOutOfRange}
      disabled={disabled}
      className={cn("flex items-center", className)}
    >
      <NumericInputControls
        showButtons={showButtons}
        size={effectiveSize}
        reducedMotion={reducedMotion}
      >
        {scrub ? (
          <NumberField.ScrubArea className="flex h-full flex-1 items-center">
            {input}
            <NumberField.ScrubAreaCursor className="cursor-ew-resize" />
          </NumberField.ScrubArea>
        ) : (
          input
        )}
      </NumericInputControls>
    </NumberField.Root>
  );
}

const STEPPER_ICON_SIZE = {
  xs: "h-3 w-3",
  sm: "h-4 w-4",
  default: "h-4 w-4",
  lg: "h-5 w-5",
  xl: "h-5 w-5",
} as const;

function NumericInputControls({
  showButtons,
  size,
  reducedMotion,
  children,
}: {
  showButtons: boolean;
  size: InputSize;
  reducedMotion: boolean;
  children: React.ReactNode;
}) {
  const stepperClasses = cn(
    STEPPER_BUTTON_CLASSES,
    !reducedMotion && transitionClasses,
    STEPPER_WIDTH[size],
  );

  return (
    <NumberField.Group
      data-slot="numeric-input-controls"
      className={cn(
        NUMERIC_GROUP_SHELL,
        NUMERIC_GROUP_SIZE[size],
        !reducedMotion && transitionClasses,
      )}
    >
      {showButtons && (
        <NumberField.Decrement
          aria-label="Decrease value"
          data-slot="numeric-input-decrement"
          className={cn(stepperClasses, "border-e border-input")}
        >
          <IconMinus className={STEPPER_ICON_SIZE[size]} aria-hidden="true" />
        </NumberField.Decrement>
      )}
      {children}
      {showButtons && (
        <NumberField.Increment
          aria-label="Increase value"
          data-slot="numeric-input-increment"
          className={cn(stepperClasses, "border-s border-input")}
        >
          <IconPlus className={STEPPER_ICON_SIZE[size]} aria-hidden="true" />
        </NumberField.Increment>
      )}
    </NumberField.Group>
  );
}

type FormattedInputBaseProps = Omit<
  React.ComponentProps<"input">,
  "type" | "onChange" | "value" | "size"
>;

interface FormattedDecimalInputProps extends FormattedInputBaseProps {
  value?: number | null;
  onChange?: (value: number | null) => void;
  fractionDigits: number;
  formatValue: (num: number) => string;
  size?: VariantProps<typeof inputVariants>["size"];
}

function FormattedDecimalInput({
  value,
  onChange,
  fractionDigits,
  formatValue,
  className,
  size,
  ...props
}: FormattedDecimalInputProps) {
  const isControlled = value !== undefined;

  const [internalValue, setInternalValue] = React.useState<number | null>(
    value ?? null,
  );

  const effectiveValue = isControlled ? value : internalValue;

  const displayValue =
    effectiveValue != null && Number.isFinite(effectiveValue)
      ? formatValue(effectiveValue)
      : "";

  const handleChange = React.useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const digits = e.target.value.replace(/[^\d]/g, "");

      if (!digits) {
        if (!isControlled) setInternalValue(null);
        onChange?.(null);

        return;
      }

      const safeFractionDigits = Math.max(0, Math.floor(fractionDigits));
      const num = parseInt(digits, 10) / Math.pow(10, safeFractionDigits);

      if (!isControlled) setInternalValue(num);
      onChange?.(num);
    },
    [fractionDigits, isControlled, onChange],
  );

  return (
    <Input
      inputMode="decimal"
      className={className}
      value={displayValue}
      onChange={handleChange}
      size={size}
      {...props}
    />
  );
}

interface CurrencyInputProps extends FormattedInputBaseProps {
  value?: number | null;
  onChange?: (value: number | null) => void;
  currency?: string;
  locale?: string;
  fractionDigits?: number;
  size?: VariantProps<typeof inputVariants>["size"];
}

function formatSafeFixed(num: number, fractionDigits: number) {
  const digits = Math.min(20, Math.max(0, Math.floor(fractionDigits)));

  return num.toFixed(digits);
}

function formatCurrency(
  num: number,
  locale: string | undefined,
  currency: string,
  fractionDigits: number,
) {
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
    }).format(num);
  } catch {
    return formatSafeFixed(num, fractionDigits);
  }
}

function formatLocaleDecimal(
  num: number,
  locale: string | undefined,
  fractionDigits: number,
  useGrouping = true,
) {
  try {
    return num.toLocaleString(locale, {
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
      useGrouping,
    });
  } catch {
    return formatSafeFixed(num, fractionDigits);
  }
}

function CurrencyInput({
  currency = "USD",
  locale,
  fractionDigits = 2,
  ...props
}: CurrencyInputProps) {
  return (
    <FormattedDecimalInput
      fractionDigits={fractionDigits}
      formatValue={(num) =>
        formatCurrency(num, locale, currency, fractionDigits)
      }
      {...props}
    />
  );
}

interface PercentageInputProps extends FormattedInputBaseProps {
  value?: number | null;
  onChange?: (value: number | null) => void;
  locale?: string;
  fractionDigits?: number;
  size?: VariantProps<typeof inputVariants>["size"];
}

function PercentageInput({
  locale,
  fractionDigits = 2,
  ...props
}: PercentageInputProps) {
  return (
    <FormattedDecimalInput
      fractionDigits={fractionDigits}
      formatValue={(num) =>
        `${formatLocaleDecimal(num, locale, fractionDigits)}%`
      }
      {...props}
    />
  );
}

interface DecimalInputProps extends FormattedInputBaseProps {
  value?: number | null;
  onChange?: (value: number | null) => void;
  locale?: string;
  fractionDigits?: number;
  useGrouping?: boolean;
  size?: VariantProps<typeof inputVariants>["size"];
}

function DecimalInput({
  locale,
  fractionDigits = 2,
  useGrouping = true,
  ...props
}: DecimalInputProps) {
  return (
    <FormattedDecimalInput
      fractionDigits={fractionDigits}
      formatValue={(num) =>
        formatLocaleDecimal(num, locale, fractionDigits, useGrouping)
      }
      {...props}
    />
  );
}

interface InputWithSpinnerProps extends Omit<
  React.ComponentProps<"input">,
  "size"
> {
  isLoading?: boolean;
  size?: VariantProps<typeof inputVariants>["size"];
}

function InputWithSpinner({
  isLoading = false,
  className,
  size,
  ...props
}: InputWithSpinnerProps) {
  const effectiveSize = size || "default";
  const reducedMotion = useReducedMotion();

  return (
    <Input
      className={className}
      size={size}
      suffix={renderLoadingSpinner(
        isLoading,
        ACTION_ICON_SIZE[effectiveSize],
        reducedMotion,
      )}
      aria-busy={isLoading || undefined}
      {...props}
    />
  );
}

interface SearchInputProps extends Omit<
  React.ComponentProps<"input">,
  "size" | "onChange"
> {
  value?: string;
  onChange?: (value: string) => void;
  onSearch?: (value: string) => void;
  debounceMs?: number;
  isLoading?: boolean;
  showClear?: boolean;
  size?: VariantProps<typeof inputVariants>["size"];
}

function assignInputRef(
  ref: React.Ref<HTMLInputElement> | undefined,
  node: HTMLInputElement | null,
) {
  // oxlint-disable-next-line anti-slop/no-runtime-typeof -- React.Ref is a callback-or-RefObject union; distinguishing callback refs is required by React.
  if (typeof ref === "function") {
    ref(node);
  } else if (ref) {
    ref.current = node;
  }
}

function useMergedInputRef(
  internalRef: React.RefObject<HTMLInputElement | null>,
  externalRef: React.Ref<HTMLInputElement> | undefined,
) {
  return React.useCallback(
    (node: HTMLInputElement | null) => {
      internalRef.current = node;
      assignInputRef(externalRef, node);
    },
    [internalRef, externalRef],
  );
}

function SearchInput({
  ref,
  value,
  defaultValue,
  onChange,
  onSearch,
  onKeyDown,
  debounceMs = 300,
  isLoading = false,
  showClear = true,
  className,
  size,
  placeholder = "Search...",
  ...props
}: SearchInputProps) {
  const [internalValue, setInternalValue] = React.useState(
    value ?? String(defaultValue ?? ""),
  );

  const debounceRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const reducedMotion = useReducedMotion();
  const mergedRef = useMergedInputRef(inputRef, ref);

  const effectiveValue = value === undefined ? internalValue : value;
  const iconSize = ACTION_ICON_SIZE[size || "default"];

  const cancelDebounce = () => {
    if (debounceRef.current !== null) {
      clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
  };

  React.useEffect(() => cancelDebounce, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = e.target.value;

    if (value === undefined) setInternalValue(newValue);
    onChange?.(newValue);
    cancelDebounce();
    debounceRef.current = setTimeout(() => onSearch?.(newValue), debounceMs);
  };

  const handleClearButton = () => {
    cancelDebounce();
    onSearch?.("");
  };

  const clearAndBlur = () => {
    cancelDebounce();

    if (value === undefined) setInternalValue("");
    onChange?.("");
    onSearch?.("");
    inputRef.current?.blur();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(e);

    if (e.defaultPrevented) return;

    if (e.key === "Enter") {
      cancelDebounce();
      onSearch?.(effectiveValue);
    } else if (e.key === "Escape" && !props.disabled && !props.readOnly) {
      clearAndBlur();
    }
  };

  return (
    <Input
      ref={mergedRef}
      type="search"
      className={className}
      size={size}
      value={effectiveValue}
      onChange={handleChange}
      onKeyDown={handleKeyDown}
      placeholder={placeholder}
      prefix={<IconSearch className={iconSize} aria-hidden="true" />}
      showClear={showClear}
      onClear={handleClearButton}
      suffix={renderLoadingSpinner(isLoading, iconSize, reducedMotion)}
      aria-busy={isLoading || undefined}
      {...props}
    />
  );
}

type PasswordStrength = {
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
  checks: { label: string; met: boolean }[];
};

/** Cheap, dependency-free strength heuristic. Not a security guarantee. */
function scorePassword(value: string): PasswordStrength {
  const checks = [
    { label: "At least 8 characters", met: value.length >= 8 },
    {
      label: "Upper & lowercase letters",
      met: /[a-z]/.test(value) && /[A-Z]/.test(value),
    },
    { label: "A number", met: /\d/.test(value) },
    { label: "A symbol", met: /[^A-Za-z0-9]/.test(value) },
  ];

  const met = checks.filter((c) => c.met).length;
  const labels = ["Very weak", "Weak", "Fair", "Good", "Strong"];
  let rawScore = 0;

  if (value) {
    rawScore = met;
  }

  // SAFETY: met is at most checks.length (5) and the labels array is indexed by
  // the same bounds; 0 covers the empty-value branch.
  const score = rawScore as PasswordStrength["score"];

  return { score, label: labels[score], checks };
}

const strengthColors = [
  "bg-destructive",
  "bg-destructive",
  "bg-warning",
  "bg-info",
  "bg-success",
];

function PasswordStrengthMeter({
  describedById,
  strength,
  reducedMotion,
}: {
  describedById: string;
  strength: PasswordStrength;
  reducedMotion: boolean;
}) {
  return (
    <div id={describedById} className="mt-2 space-y-1.5">
      <Meter.Root
        value={strength.score * 25}
        min={0}
        max={100}
        aria-valuetext={`${strength.label} (${strength.score} of 4)`}
        className="flex items-center gap-2"
      >
        {/* kira-kit-ignore spacing-scale: data-viz track hairline, not a control height */}
        <Meter.Track className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
          <Meter.Indicator
            className={cn(
              strengthColors[strength.score],
              "h-full rounded-full",
              {
                // kira-kit-ignore layout-transitions: meter fill width is the value animation, driven by Base UI inline width
                "transition-[width,background-color] duration-300":
                  !reducedMotion,
              },
            )}
          />
        </Meter.Track>
        <span className="w-16 text-right text-xs font-medium tabular-nums text-muted-foreground">
          {strength.label}
        </span>
      </Meter.Root>
      <ul className="space-y-0.5">
        {strength.checks.map((c) => (
          // kira-kit-ignore spacing-scale: meter label row keeps the compact optical gap
          <li
            key={c.label}
            className={cn(
              "flex items-center gap-1.5 text-xs",
              c.met ? "text-success" : "text-muted-foreground",
            )}
          >
            {c.met && <IconCheck className="h-3 w-3" aria-hidden="true" />}
            {!c.met && (
              <IconX className="h-3 w-3 opacity-50" aria-hidden="true" />
            )}
            {c.label}
          </li>
        ))}
      </ul>
    </div>
  );
}

interface PasswordInputProps extends Omit<
  InputProps,
  "type" | "suffix" | "showCopy"
> {
  /** Show a live strength meter + requirement checklist below the field. */
  showStrength?: boolean;
}

const PasswordInput = React.forwardRef<HTMLInputElement, PasswordInputProps>(
  // oxlint-disable-next-line complexity -- count is prop-destructure defaults (idiomatic React), not branching
  (
    {
      showStrength = false,
      value,
      defaultValue,
      onChange,
      autoComplete = "new-password",
      className,
      size,
      "aria-describedby": ariaDescribedBy,
      ...props
    },
    ref,
  ) => {
    const [visible, setVisible] = React.useState(false);

    const [uncontrolledValue, setUncontrolledValue] = React.useState(() =>
      String(defaultValue ?? ""),
    );

    const describedById = React.useId();
    const reducedMotion = useReducedMotion();

    const effectivePassword =
      value === undefined ? uncontrolledValue : String(value);

    const strength = showStrength ? scorePassword(effectivePassword) : null;
    const inputType = visible ? "text" : "password";
    const toggleLabel = visible ? "Hide password" : "Show password";

    const describedBy =
      [ariaDescribedBy, showStrength ? describedById : undefined]
        .filter(Boolean)
        .join(" ") || undefined;

    const iconSize = ACTION_ICON_SIZE[size || "default"];

    const handleChange: NonNullable<PasswordInputProps["onChange"]> = (e) => {
      if (value === undefined) setUncontrolledValue(e.target.value);
      onChange?.(e);
    };

    return (
      <div data-slot="password-input" className="w-full">
        <Input
          ref={ref}
          type={inputType}
          value={value}
          defaultValue={defaultValue}
          onChange={handleChange}
          autoComplete={autoComplete}
          size={size}
          className={className}
          aria-describedby={describedBy}
          suffix={
            <button
              type="button"
              data-slot="password-input-toggle"
              disabled={props.disabled}
              // Toggling must not steal focus from the field.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setVisible((v) => !v)}
              className={cn(
                ACTION_BUTTON_CLASSES,
                !reducedMotion && transitionClasses,
              )}
              aria-label={toggleLabel}
              aria-pressed={visible}
            >
              {visible && (
                <IconEyeOff className={iconSize} aria-hidden="true" />
              )}
              {!visible && <IconEye className={iconSize} aria-hidden="true" />}
            </button>
          }
          {...props}
        />
        {strength && (
          <PasswordStrengthMeter
            describedById={describedById}
            strength={strength}
            reducedMotion={reducedMotion}
          />
        )}
      </div>
    );
  },
);

PasswordInput.displayName = "PasswordInput";

interface TagInputProps extends Omit<
  React.ComponentProps<"input">,
  "value" | "onChange" | "size" | "list"
> {
  value?: string[];
  defaultValue?: string[];
  onChange?: (tags: string[]) => void;
  size?: VariantProps<typeof inputVariants>["size"];
  /** Keys that commit the current draft as a tag. */
  separators?: string[];
  maxTags?: number;
  allowDuplicates?: boolean;
}

function keyedTags(tags: readonly string[]) {
  const occurrences = new Map<string, number>();

  return tags.map((tag) => {
    const occurrence = occurrences.get(tag) ?? 0;
    occurrences.set(tag, occurrence + 1);

    return { tag, key: JSON.stringify([tag, occurrence]) };
  });
}

function addTagDraft(
  draft: string,
  tags: string[],
  maxTags: number | undefined,
  allowDuplicates: boolean,
  commit: (next: string[]) => void,
  setDraft: React.Dispatch<React.SetStateAction<string>>,
) {
  const tag = draft.trim();

  if (!tag) return;

  if (maxTags !== undefined && tags.length >= maxTags) return;

  if (!allowDuplicates && tags.includes(tag)) return;

  commit([...tags, tag]);
  setDraft("");
}

function TagChip({ tag, readOnly }: { tag: string; readOnly?: boolean }) {
  return (
    // kira-kit-ignore spacing-scale: TagInput chip metrics are a documented exception
    <Combobox.Chip className="inline-flex items-center gap-1 rounded-md bg-muted px-1.5 py-0.5 text-xs font-medium">
      {tag}
      {!readOnly && (
        <Combobox.ChipRemove
          className="flex size-4 items-center justify-center rounded-sm text-muted-foreground hover:text-foreground"
          aria-label={`Remove ${tag}`}
        >
          <IconX className="h-3 w-3" aria-hidden="true" />
        </Combobox.ChipRemove>
      )}
    </Combobox.Chip>
  );
}

function useTagInputState({
  value,
  defaultValue,
  onChange,
  maxTags,
  allowDuplicates,
  locked,
}: {
  value?: string[];
  defaultValue: string[];
  onChange?: (tags: string[]) => void;
  maxTags?: number;
  allowDuplicates: boolean;
  locked: boolean;
}) {
  const [internal, setInternal] = React.useState<string[]>(defaultValue);
  const [draft, setDraft] = React.useState("");
  const tags = value ?? internal;

  const commit = (next: string[]) => {
    if (locked) return;

    if (value === undefined) setInternal(next);
    onChange?.(next);
  };

  const addDraft = () => {
    if (locked) return;
    addTagDraft(draft, tags, maxTags, allowDuplicates, commit, setDraft);
  };

  return { tags, draft, setDraft, commit, addDraft };
}

const TagInput = React.forwardRef<HTMLInputElement, TagInputProps>(
  // oxlint-disable-next-line complexity -- count is prop-destructure defaults (idiomatic React), not branching
  (
    {
      value,
      defaultValue = [],
      onChange,
      onKeyDown,
      onBlur,
      size = "default",
      separators = ["Enter", ","],
      maxTags,
      allowDuplicates = false,
      className,
      disabled,
      readOnly,
      placeholder = "Add tag…",
      ...props
    },
    ref,
  ) => {
    const locked = Boolean(disabled || readOnly);

    const { tags, draft, setDraft, commit, addDraft } = useTagInputState({
      value,
      defaultValue,
      onChange,
      maxTags,
      allowDuplicates,
      locked,
    });

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
      onKeyDown?.(e);

      if (e.defaultPrevented || e.nativeEvent.isComposing || locked) return;

      if (separators.includes(e.key)) {
        e.preventDefault();
        addDraft();
      }
    };

    const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
      onBlur?.(e);

      if (!e.defaultPrevented) addDraft();
    };

    return (
      <Combobox.Root
        multiple
        value={tags}
        onValueChange={(next) => commit([...next])}
        inputValue={draft}
        onInputValueChange={(next) => {
          if (!locked) setDraft(next);
        }}
        disabled={disabled}
        open={false}
      >
        {/* kira-kit-ignore spacing-scale: TagInput chip metrics are a documented exception */}
        <Combobox.Chips
          data-slot="tag-input"
          className={cn(
            inputVariants({ size }),
            "flex h-auto flex-wrap items-center gap-1.5 py-1 has-[>input:focus-visible]:border-ring has-[>input:focus-visible]:ring-ring has-[>input:focus-visible]:ring-[3px]",
            TAG_INPUT_MIN_HEIGHT[size || "default"],
            { "pointer-events-none opacity-50": disabled },
            className,
          )}
        >
          {keyedTags(tags).map(({ tag, key }) => (
            <TagChip key={key} tag={tag} readOnly={readOnly} />
          ))}
          <Combobox.Input
            ref={ref}
            readOnly={readOnly}
            placeholder={tags.length === 0 ? placeholder : ""}
            className="h-6 min-w-24 flex-1 bg-transparent text-inherit outline-none placeholder:text-muted-foreground"
            onKeyDown={handleKeyDown}
            onBlur={handleBlur}
            {...props}
          />
        </Combobox.Chips>
      </Combobox.Root>
    );
  },
);

TagInput.displayName = "TagInput";

export {
  Input,
  inputVariants,
  CharacterCounter,
  NumericInput,
  InputWithSpinner,
  CurrencyInput,
  PercentageInput,
  DecimalInput,
  SearchInput,
  PasswordInput,
  TagInput,
};

export type {
  InputProps,
  NumericInputProps,
  InputWithSpinnerProps,
  CurrencyInputProps,
  PercentageInputProps,
  DecimalInputProps,
  SearchInputProps,
  PasswordInputProps,
  TagInputProps,
};
