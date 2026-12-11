/* oxlint-disable react/only-export-components -- public color utilities accompany the component */
/* kira-kit-ignore-file raw-colors: swatch palette entries and default values are colour data, not theme styling */
"use client";

import * as React from "react";
import {
  isFunctionProp,
  omitComponentProps,
  resolveComponentDefaults,
} from "@/lib/component-utils";
import { cva, type VariantProps } from "class-variance-authority";
import { hsvaToHexa, type HsvaColor } from "@uiw/color-convert";
import Saturation from "@uiw/react-color-saturation";
import {
  IconCheck,
  IconColorPicker,
  IconCopy,
  IconLoader2,
} from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { KiraSelect } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { useColorPicker } from "@/hooks/use-color-picker";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import {
  colorValue,
  findAccessibleColor,
  formatColor,
  getContrastRatio,
  initialColor,
  isOklchInSrgb,
  parseColor,
  parseOklchInput,
  serializeColorToken,
  type ColorFormat,
  type ColorInput,
  type ColorPickerValue,
} from "@/lib/color-picker";
import { cn } from "cn";

const colorPickerVariants = cva(
  // kira-kit-ignore spacing-scale: compact swatch-field stack gap
  "inline-flex min-w-0 max-w-full flex-col gap-1.5",
  {
    variants: {
      size: {
        sm: "gap-1 text-xs",
        default: "text-sm",
        lg: "gap-2 text-base",
      },
    },
    defaultVariants: { size: "default" },
  },
);

const DEFAULT_SWATCHES = [
  "#F8371A",
  "#F97C1B",
  "#FAC81C",
  "#3FD0B6",
  "#2CADF6",
  "#6462FC",
] as const;

const CHECKERBOARD = {
  background:
    "repeating-conic-gradient(var(--muted) 0% 25%, var(--background) 0% 50%) 50% / 8px 8px",
};

const FORMATS = [
  { value: "hex", label: "HEX" },
  { value: "hexa", label: "HEXA" },
  { value: "rgb", label: "RGB" },
  { value: "hsl", label: "HSL" },
  { value: "oklch", label: "OKLCH" },
] satisfies { value: ColorFormat; label: string }[];

const CONTRAST_TARGETS = {
  AA: { normal: 4.5, large: 3 },
  AAA: { normal: 7, large: 4.5 },
};

const TRIGGER_PREVIEW_SIZES = {
  sm: "size-7",
  default: "size-8",
  lg: "size-9",
} as const;

const TRIGGER_INPUT_SIZES = {
  sm: "sm",
  default: "default",
  lg: "lg",
} as const;

// SAFETY: Immutable fallback tokens preserve the component's public default values.
const COLOR_PICKER_DEFAULTS = {
  defaultValue: "#3b82f6",
  swatches: [],
  hideContrastRatio: false,
  hideDefaultSwatches: false,
  showAlpha: false,
  showHarmonies: false,
  showBackgroundPreview: false,
  showCopyButton: true,
  defaultOpen: false,
  disabled: false,
  readOnly: false,
  required: false,
  invalid: false,
  label: "Color",
  announceFeedback: true,
} as const;

// SAFETY: This immutable list names the composition props removed from the native root.
const COLOR_PICKER_COMPOSITION_KEYS = [
  "value",
  "defaultValue",
  "format",
  "defaultFormat",
  "type",
  "onFormatChange",
  "size",
  "swatches",
  "hideContrastRatio",
  "hideDefaultSwatches",
  "showAlpha",
  "defaultAlpha",
  "showHarmonies",
  "showBackgroundPreview",
  "showCopyButton",
  "onValueChange",
  "open",
  "defaultOpen",
  "onOpenChange",
  "children",
  "disabled",
  "disabledReason",
  "readOnly",
  "name",
  "required",
  "invalid",
  "error",
  "label",
  "contentClassName",
  "onError",
  "onFeedback",
  "announceFeedback",
  "className",
] as const;

// SAFETY: Immutable fallback tokens preserve the component's public default values.
const KIRA_COLOR_PICKER_DEFAULTS = {
  textSize: "normal",
  contrastLevel: "AA",
  showAccessibleSuggestion: false,
  tokenName: "brand.primary",
  showTokenPreview: true,
  copyText: writeColorClipboard,
  defaultValue: "#3b82f6",
  disabled: false,
  readOnly: false,
} as const;

// SAFETY: This immutable list names the composition props removed from the native root.
const KIRA_COLOR_PICKER_COMPOSITION_KEYS = [
  "background",
  "textSize",
  "contrastLevel",
  "showAccessibleSuggestion",
  "tokenName",
  "showTokenPreview",
  "copyText",
  "value",
  "defaultValue",
  "defaultAlpha",
  "format",
  "defaultFormat",
  "type",
  "onFormatChange",
  "onValueChange",
  "onFeedback",
  "onError",
  "disabled",
  "readOnly",
  "className",
  "size",
] as const;

type ColorPickerError = {
  type: "invalid" | "format" | "clipboard" | "eyedropper";
  message: string;
};

interface ColorPickerProps
  extends
    Omit<
      React.ComponentPropsWithoutRef<"div">,
      "defaultValue" | "children" | "onError"
    >,
    VariantProps<typeof colorPickerVariants> {
  value?: ColorInput;
  defaultValue?: ColorInput;
  /** Controlled display format. */
  format?: ColorFormat;
  defaultFormat?: ColorFormat;
  /** @deprecated Use defaultFormat. */
  type?: ColorFormat;
  onFormatChange?: (format: ColorFormat) => void;
  swatches?: readonly string[];
  hideContrastRatio?: boolean;
  hideDefaultSwatches?: boolean;
  showAlpha?: boolean;
  defaultAlpha?: number;
  showHarmonies?: boolean;
  showBackgroundPreview?: boolean;
  showCopyButton?: boolean;
  onValueChange?: (value: ColorPickerValue) => void;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** One element receiving Base UI trigger props through render. */
  children?: React.ReactElement;
  disabled?: boolean;
  disabledReason?: string;
  readOnly?: boolean;
  name?: string;
  required?: boolean;
  invalid?: boolean;
  error?: string;
  label?: string;
  contentClassName?: string;
  onError?: (error: ColorPickerError) => void;
  /** Lets a composed workflow share one live status region. */
  onFeedback?: (message: string) => void;
  announceFeedback?: boolean;
}

interface BrowserEyeDropper {
  open: (options?: { signal?: AbortSignal }) => Promise<{ sRGBHex: string }>;
}

function eyeDropperConstructor() {
  if (typeof window === "undefined" || !window.isSecureContext)
    return undefined;

  // SAFETY: this optional browser API is only constructed after feature detection.
  return (window as Window & { EyeDropper?: new () => BrowserEyeDropper })
    .EyeDropper;
}

function subscribeToBrowserCapabilities() {
  return () => {};
}

function ColorSwatches({
  title,
  colors,
  current,
  disabled,
  singleRow = false,
  onSelect,
}: {
  title: string;
  colors: readonly string[];
  current: HsvaColor | null;
  disabled: boolean;
  singleRow?: boolean;
  onSelect: (color: HsvaColor) => void;
}) {
  const valid = Array.from(
    new Set(
      colors
        .map((color) => {
          const parsed = parseColor(color);

          return parsed ? hsvaToHexa(parsed).toLowerCase() : null;
        })
        .filter((color): color is string => color !== null),
    ),
  );

  if (!valid.length) return null;

  return (
    <div
      data-slot="color-picker-swatches"
      className="space-y-2"

      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- This composite div groups controls or content without introducing fieldset form behavior, default styling, or a different public ref element.
      role="group"
      aria-label={title}
    >
      <p className="text-xs font-medium text-muted-foreground">{title}</p>
      <div
        className={cn(
          "flex gap-2",
          singleRow ? "flex-nowrap overflow-x-auto" : "flex-wrap",
        )}
      >
        {valid.map((color) => (
          <Button
            key={color}
            variant="outline"
            size="icon-sm"
            data-slot="color-picker-swatch"
            disabled={disabled}
            aria-label={"Select " + color}
            aria-pressed={
              current !== null && hsvaToHexa(current).toLowerCase() === color
            }
            onClick={() => {
              const parsed = parseColor(color);

              if (parsed) onSelect(parsed);
            }}
            className="relative overflow-hidden"
            style={CHECKERBOARD}
          >
            <span
              data-slot="color-picker-swatch-color"
              aria-hidden="true"
              className="relative grid size-8 shrink-0 place-items-center"
              style={{ backgroundColor: color }}
            >
              {current !== null &&
                hsvaToHexa(current).toLowerCase() === color && (
                  <IconCheck
                    data-slot="color-picker-swatch-indicator"
                    aria-hidden="true"
                    className="size-4 rounded-sm bg-background text-foreground"
                  />
                )}
            </span>
          </Button>
        ))}
      </div>
    </div>
  );
}

function commitColorTextValue({
  draft,
  value,
  disabled,
  readOnly,
  onCommit,
  onError,
  onNotice,
  setDraft,
  setError,
}: {
  draft: string;
  value: string;
  disabled: boolean;
  readOnly: boolean;
  onCommit: (color: HsvaColor) => void;
  onError: (message: string) => void;
  onNotice: (message: string) => void;
  setDraft: React.Dispatch<React.SetStateAction<string>>;
  setError: React.Dispatch<React.SetStateAction<string | null>>;
}) {
  if (disabled || readOnly || draft === value) return;
  const parsed = parseColor(draft);

  if (!parsed) {
    const message = "Enter a valid HEX, RGB, HSL or OKLCH color.";
    setError(message);
    onError(message);

    return;
  }

  onCommit(parsed);
  const requestedOklch = parseOklchInput(draft);

  if (requestedOklch && !isOklchInSrgb(requestedOklch))
    onNotice(
      "Mapped to sRGB. Chroma was reduced to fit this picker’s color space.",
    );
  setError(null);
  // A controlled picker displays only the accepted value after committing.
  setDraft(value);
}

function handleColorTextKeyDown({
  event,
  draft,
  value,
  commit,
  setDraft,
  setError,
}: {
  event: React.KeyboardEvent<HTMLInputElement>;
  draft: string;
  value: string;
  commit: () => void;
  setDraft: React.Dispatch<React.SetStateAction<string>>;
  setError: React.Dispatch<React.SetStateAction<string | null>>;
}) {
  if (event.key === "Enter") {
    event.preventDefault();
    commit();
  }

  if (event.key === "Escape" && draft !== value) {
    event.preventDefault();
    event.stopPropagation();
    setDraft(value);
    setError(null);
  }
}

type ColorTextFieldProps = {
  id: string;
  value: string;
  format: ColorFormat;
  disabled: boolean;
  readOnly: boolean;
  onCommit: (color: HsvaColor) => void;
  onError: (message: string) => void;
  onNotice: (message: string) => void;
};

function ColorTextField({
  id,
  value,
  format,
  disabled,
  readOnly,
  onCommit,
  onError,
  onNotice,
}: ColorTextFieldProps) {
  const [draft, setDraft] = React.useState(value);
  const [previous, setPrevious] = React.useState({ value, format });
  const [error, setError] = React.useState<string | null>(null);

  if (previous.value !== value || previous.format !== format) {
    setPrevious({ value, format });
    setDraft(value);
    setError(null);
  }

  const commit = () =>
    commitColorTextValue({
      draft,
      value,
      disabled,
      readOnly,
      onCommit,
      onError,
      onNotice,
      setDraft,
      setError,
    });

  const describedBy = error ? id + "-error" : id + "-hint";

  return (
    // kira-kit-ignore spacing-scale: compact swatch-field stack gap
    <div
      data-slot="color-picker-value-field"
      className="flex min-w-0 flex-col gap-1.5"
    >
      <label htmlFor={id} className="block text-xs font-medium leading-4">
        Color value
      </label>
      <Input
        id={id}
        size="sm"
        data-slot="color-picker-value-input"
        value={draft}
        disabled={disabled}
        readOnly={readOnly}
        spellCheck={false}
        autoComplete="off"
        className="font-mono text-base sm:text-xs"
        aria-invalid={!!error}
        aria-describedby={describedBy}
        onChange={(event) => {
          setDraft(event.target.value);
          setError(null);
        }}
        onBlur={commit}
        onKeyDown={(event) =>
          handleColorTextKeyDown({
            event,
            draft,
            value,
            commit,
            setDraft,
            setError,
          })
        }
      />
      <p
        id={describedBy}
        data-slot="color-picker-value-hint"
        className={cn(
          "text-xs",
          error ? "text-destructive" : "text-muted-foreground",
        )}
      >
        {error ?? "Press Enter or leave the field to apply."}
      </p>
    </div>
  );
}

type ColorSlidersProps = {
  color: HsvaColor;
  showAlpha: boolean;
  disabled: boolean;
  readOnly: boolean;
  onChange: (color: HsvaColor) => void;
  onCommit: (color: HsvaColor) => void;
};

function ColorSliders({
  color,
  showAlpha,
  disabled,
  readOnly,
  onChange,
  onCommit,
}: ColorSlidersProps) {
  const saturationBrightness = [
    { key: "s" as const, label: "Saturation", value: color.s },
    { key: "v" as const, label: "Brightness", value: color.v },
  ];

  return (
    <div data-slot="color-picker-sliders" className="space-y-2">
      <Slider
        label="Hue"
        value={color.h}
        min={0}
        max={359}
        step={1}
        size="sm"
        disabled={disabled}
        readOnly={readOnly}
        tooltipMode="never"
        getValueText={(value) => Math.round(value) + " degrees"}
        onValueChange={(h) => onChange({ ...color, h })}
        onValueCommitted={(h) => onCommit({ ...color, h })}
        className="**:data-[slot=slider-header]:sr-only **:data-[slot=slider-track]:bg-[linear-gradient(to_right,red,yellow,lime,cyan,blue,magenta,red)] **:data-[slot=slider-range]:bg-transparent!"
      />
      <div
        data-slot="color-picker-keyboard-channels"
        className="sr-only focus-within:not-sr-only focus-within:space-y-3"
      >
        {saturationBrightness.map((control) => (
          <Slider
            key={control.key}
            label={control.label}
            value={control.value}
            min={0}
            max={100}
            step={1}
            size="sm"
            tooltipMode="never"
            disabled={disabled}
            readOnly={readOnly}
            getValueText={(value) => Math.round(value) + " percent"}
            onValueChange={(value) =>
              onChange({ ...color, [control.key]: value })
            }
            onValueCommitted={(value) =>
              onCommit({ ...color, [control.key]: value })
            }
          />
        ))}
      </div>
      {showAlpha && (
        <Slider
          label="Opacity"
          value={color.a * 100}
          min={0}
          max={100}
          step={1}
          size="sm"
          disabled={disabled}
          readOnly={readOnly}
          tooltipMode="never"
          getValueText={(value) => Math.round(value) + " percent"}
          onValueChange={(value) => onChange({ ...color, a: value / 100 })}
          onValueCommitted={(value) => onCommit({ ...color, a: value / 100 })}
        />
      )}
    </div>
  );
}

type ColorPickerResolvedProps = ReturnType<
  typeof resolveComponentDefaults<
    ColorPickerProps,
    typeof COLOR_PICKER_DEFAULTS
  >
>;

function getColorPickerValidationText(
  error: string | undefined,
  value: ColorInput | undefined,
  requiredError: boolean,
) {
  if (error) return error;

  if (value !== undefined && value !== "" && !parseColor(value))
    return "The supplied color is invalid.";

  if (requiredError) return "Choose a color.";

  return "";
}

function getColorPickerDescribedBy(
  id: string,
  errorText: string,
  disabledReason: string | undefined,
) {
  return (
    [errorText && id + "-error", disabledReason && id + "-reason"]
      .filter(Boolean)
      .join(" ") || undefined
  );
}

function isColorCopyCurrent(
  mountedRef: React.RefObject<boolean>,
  generation: number,
  copyGenerationRef: React.RefObject<number>,
) {
  return mountedRef.current && generation === copyGenerationRef.current;
}

async function runColorCopy(
  resolved: ColorPickerResolvedProps,
  core: ReturnType<typeof useColorPickerCore>,
  report: (message: string, options?: { visible?: boolean }) => void,
  copyGenerationRef: React.RefObject<number>,
  mountedRef: React.RefObject<boolean>,
  feedbackTimerRef: React.RefObject<ReturnType<typeof setTimeout> | null>,
) {
  if (resolved.disabled || !core.hasValue || core.copyState === "pending")
    return;
  const generation = ++copyGenerationRef.current;
  core.setCopyState("pending");
  report("Copying color…");

  try {
    const text = await core.picker.copyToClipboard(core.colorFormat);

    if (!isColorCopyCurrent(mountedRef, generation, copyGenerationRef)) return;
    core.setCopyState("success");
    report("Copied " + text + ".");

    if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    feedbackTimerRef.current = setTimeout(
      () => core.setCopyState("idle"),
      2000,
    );
  } catch {
    if (!isColorCopyCurrent(mountedRef, generation, copyGenerationRef)) return;

    const message =
      "Could not copy. Select the color text and copy it manually.";

    core.setCopyState("error");
    report(message);
    resolved.onError?.({ type: "clipboard", message });
  }
}

function reportScreenPickError({
  mountedRef,
  eyeAbortRef,
  controller,
  isAbortError,
  report,
  onError,
}: {
  mountedRef: React.RefObject<boolean>;
  eyeAbortRef: React.RefObject<AbortController | null>;
  controller: AbortController;
  isAbortError: boolean;
  report: (message: string, options?: { visible?: boolean }) => void;
  onError: ColorPickerProps["onError"];
}) {
  if (!mountedRef.current || eyeAbortRef.current !== controller) return;

  if (controller.signal.aborted || isAbortError) {
    report("Screen selection cancelled.");

    return;
  }

  const message = "Screen selection failed. Enter a color or use the sliders.";

  report(message);
  onError?.({ type: "eyedropper", message });
}

function isCurrentScreenPick(
  mountedRef: React.RefObject<boolean>,
  controller: AbortController,
  eyeAbortRef: React.RefObject<AbortController | null>,
) {
  return (
    mountedRef.current &&
    !controller.signal.aborted &&
    eyeAbortRef.current === controller
  );
}

async function runScreenColorPick(
  resolved: ColorPickerResolvedProps,
  core: ReturnType<typeof useColorPickerCore>,
  report: (message: string, options?: { visible?: boolean }) => void,
  eyeAbortRef: React.RefObject<AbortController | null>,
  mountedRef: React.RefObject<boolean>,
  commitScreenColorRef: React.RefObject<(color: HsvaColor) => void>,
) {
  const Constructor = eyeDropperConstructor();

  if (!Constructor || !core.screenSelectionEnabled || core.eyePending) return;
  const controller = new AbortController();
  eyeAbortRef.current = controller;
  core.setEyePending(true);
  report("Choose a color on screen. Escape cancels.");

  try {
    const result = await new Constructor().open({ signal: controller.signal });

    if (!isCurrentScreenPick(mountedRef, controller, eyeAbortRef)) return;
    const color = parseColor(result.sRGBHex);

    if (!color) throw new Error("The screen color could not be read.");
    commitScreenColorRef.current(color);
  } catch (cause) {
    reportScreenPickError({
      mountedRef,
      eyeAbortRef,
      controller,
      isAbortError:
        cause instanceof DOMException && cause.name === "AbortError",
      report,
      onError: resolved.onError,
    });
  } finally {
    if (eyeAbortRef.current === controller) {
      eyeAbortRef.current = null;

      if (mountedRef.current) core.setEyePending(false);
    }
  }
}

function deriveColorPickerState({
  resolved,
  picker,
  internalFormat,
  internalOpen,
  hasInternalValue,
  requiredError,
}: {
  resolved: ColorPickerResolvedProps;
  picker: ReturnType<typeof useColorPicker>;
  internalFormat: ColorFormat;
  internalOpen: boolean;
  hasInternalValue: boolean;
  requiredError: boolean;
}) {
  const colorFormat = resolved.format ?? internalFormat;

  const hasValue =
    resolved.value === undefined
      ? hasInternalValue
      : !!parseColor(resolved.value);

  const errorText = getColorPickerValidationText(
    resolved.error,
    resolved.value,
    requiredError,
  );

  const popupOpen = !resolved.disabled && (resolved.open ?? internalOpen);
  const formatted = hasValue ? picker.formatValue(colorFormat) : "";

  const canonical = hasValue
    ? formatColor(picker.colorHsv, "hex", picker.alpha < 1)
    : "";

  const screenSelectionEnabled =
    popupOpen && !resolved.disabled && !resolved.readOnly;

  return {
    colorFormat,
    hasValue,
    errorText,
    popupOpen,
    formatted,
    canonical,
    screenSelectionEnabled,
  };
}

function useColorPickerCore(resolved: ColorPickerResolvedProps) {
  const id = React.useId();
  const reducedMotion = useReducedMotion();

  const [internalFormat, setInternalFormat] = React.useState<ColorFormat>(
    resolved.defaultFormat ?? resolved.type ?? "hex",
  );

  const [internalOpen, setInternalOpen] = React.useState(resolved.defaultOpen);

  const [hasInternalValue, setHasInternalValue] = React.useState(
    () => !!parseColor(resolved.defaultValue),
  );

  const [feedback, setFeedback] = React.useState("");
  const [visibleFeedback, setVisibleFeedback] = React.useState("");

  const [copyState, setCopyState] = React.useState<
    "idle" | "pending" | "success" | "error"
  >("idle");

  const [eyePending, setEyePending] = React.useState(false);
  const [requiredError, setRequiredError] = React.useState(false);

  const picker = useColorPicker({
    value: resolved.value,
    defaultValue: resolved.defaultValue,
    showAlpha: resolved.showAlpha,
    defaultAlpha: resolved.defaultAlpha,
    maxRecentColors: 6,
    disabled: resolved.disabled,
    readOnly: resolved.readOnly,
    onValueChange: resolved.onValueChange,
  });

  const derived = deriveColorPickerState({
    resolved,
    picker,
    internalFormat,
    internalOpen,
    hasInternalValue,
    requiredError,
  });

  if (eyePending && !derived.screenSelectionEnabled) setEyePending(false);

  const [previousCopyValue, setPreviousCopyValue] = React.useState(
    derived.formatted,
  );

  if (previousCopyValue !== derived.formatted) {
    setPreviousCopyValue(derived.formatted);

    if (copyState !== "idle") {
      setCopyState("idle");
      setFeedback("");
      setVisibleFeedback("");
    }
  }

  const eyedropperSupported = React.useSyncExternalStore(
    subscribeToBrowserCapabilities,
    () => !!eyeDropperConstructor(),
    () => false,
  );

  return {
    id,
    reducedMotion,
    setInternalFormat,
    setInternalOpen,
    setHasInternalValue,
    feedback,
    setFeedback,
    visibleFeedback,
    setVisibleFeedback,
    copyState,
    setCopyState,
    eyePending,
    setEyePending,
    setRequiredError,
    picker,
    eyedropperSupported,
    ...derived,
  };
}

function useColorPickerAsyncActions({
  resolved,
  core,
  report,
  changeColor,
}: {
  resolved: ColorPickerResolvedProps;
  core: ReturnType<typeof useColorPickerCore>;
  report: (message: string, options?: { visible?: boolean }) => void;
  changeColor: (color: HsvaColor, options?: { recordRecent?: boolean }) => void;
}) {
  const eyeAbortRef = React.useRef<AbortController | null>(null);

  const commitScreenColorRef = React.useRef<(color: HsvaColor) => void>(
    () => {},
  );

  const feedbackTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  const mountedRef = React.useRef(true);
  const copyGenerationRef = React.useRef(0);

  React.useLayoutEffect(() => {
    commitScreenColorRef.current = (color) => {
      if (core.screenSelectionEnabled)
        changeColor({ ...color, a: core.picker.alpha });
    };
  });

  React.useLayoutEffect(
    () => () => {
      const controller = eyeAbortRef.current;
      eyeAbortRef.current = null;
      controller?.abort();
    },
    [core.screenSelectionEnabled],
  );

  React.useEffect(
    () => () => {
      copyGenerationRef.current += 1;

      if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    },
    [core.formatted, resolved.disabled],
  );

  React.useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
      copyGenerationRef.current += 1;

      // oxlint-disable-next-line react-hooks/exhaustive-deps -- Cleanup must cancel the latest pending operation or timer stored in this stable ref, including work started after effect setup.
      eyeAbortRef.current?.abort();

      // oxlint-disable-next-line react-hooks/exhaustive-deps -- Cleanup must cancel the latest pending operation or timer stored in this stable ref, including work started after effect setup.
      if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    };
  }, []);

  return {
    bumpCopyGeneration: () => {
      copyGenerationRef.current += 1;
    },
    abortEyeDropper: () => {
      eyeAbortRef.current?.abort();
      eyeAbortRef.current = null;
    },
    copy: () =>
      runColorCopy(
        resolved,
        core,
        report,
        copyGenerationRef,
        mountedRef,
        feedbackTimerRef,
      ),
    pickFromScreen: () =>
      runScreenColorPick(
        resolved,
        core,
        report,
        eyeAbortRef,
        mountedRef,
        commitScreenColorRef,
      ),
  };
}

function useColorPickerDomEffects({
  resolved,
  core,
  onGetRoot,
  endSaturationDrag,
}: {
  resolved: ColorPickerResolvedProps;
  core: ReturnType<typeof useColorPickerCore>;
  onGetRoot: () => HTMLDivElement | null;
  endSaturationDrag: () => void;
}) {
  const finishSaturationDrag = React.useEffectEvent(() => endSaturationDrag());

  React.useEffect(() => {
    if (!core.popupOpen) return;
    const handlePointerEnd = () => finishSaturationDrag();
    window.addEventListener("pointerup", handlePointerEnd);
    window.addEventListener("pointercancel", handlePointerEnd);

    return () => {
      window.removeEventListener("pointerup", handlePointerEnd);
      window.removeEventListener("pointercancel", handlePointerEnd);
    };
  }, [core.popupOpen]);

  const resetFormValue = React.useEffectEvent(() => {
    core.picker.reset();
    core.setHasInternalValue(!!parseColor(resolved.defaultValue));
    core.setRequiredError(false);
    core.setCopyState("idle");
  });

  const resolveForm = React.useEffectEvent(() => onGetRoot()?.closest("form"));

  React.useEffect(() => {
    const form = resolveForm();
    const reset = () => resetFormValue();
    form?.addEventListener("reset", reset);

    return () => form?.removeEventListener("reset", reset);
  }, []);
}

function useColorPickerInteraction(
  resolved: ColorPickerResolvedProps,
  core: ReturnType<typeof useColorPickerCore>,
  onGetRoot: () => HTMLDivElement | null,
) {
  const pendingRecentRef = React.useRef<HsvaColor | null>(null);
  const draggingSaturationRef = React.useRef(false);

  const report = (message: string, options?: { visible?: boolean }) => {
    core.setFeedback(message);

    if (options?.visible !== false) core.setVisibleFeedback(message);
    resolved.onFeedback?.(message);
  };

  const commitRecentColor = (color?: HsvaColor | null) => {
    const target = color ?? pendingRecentRef.current;
    pendingRecentRef.current = null;

    if (!target || resolved.disabled || resolved.readOnly) return;
    core.picker.addRecentColor(formatColor(target, "hex", target.a < 1));
  };

  let bumpCopyGeneration: (() => void) | undefined;

  const changeColor = (
    color: HsvaColor,
    options?: { recordRecent?: boolean },
  ) => {
    if (resolved.disabled || resolved.readOnly) return;
    const recordRecent = options?.recordRecent !== false;
    bumpCopyGeneration?.();
    core.setCopyState("idle");
    core.setVisibleFeedback("");
    core.setRequiredError(false);

    if (resolved.value === undefined) core.setHasInternalValue(true);
    pendingRecentRef.current = recordRecent ? null : color;
    core.picker.setColor(color, undefined, { recordRecent });
    report(
      `Color set to ${formatColor(color, core.colorFormat, resolved.showAlpha || color.a < 1)}.`,
      { visible: false },
    );
  };

  const asyncActions = useColorPickerAsyncActions({
    resolved,
    core,
    report,
    changeColor,
  });

  bumpCopyGeneration = asyncActions.bumpCopyGeneration;

  const endSaturationDrag = () => {
    if (!draggingSaturationRef.current) return;
    draggingSaturationRef.current = false;
    commitRecentColor();
  };

  useColorPickerDomEffects({
    resolved,
    core,
    onGetRoot,
    endSaturationDrag,
  });

  return {
    report,
    commitRecentColor,
    changeColor,
    changeOpen: (next: boolean) => {
      if (resolved.disabled && next) return;

      if (resolved.open === undefined) core.setInternalOpen(next);

      if (!next) {
        draggingSaturationRef.current = false;
        commitRecentColor();
        asyncActions.abortEyeDropper();
        core.setEyePending(false);
      }

      resolved.onOpenChange?.(next);
    },
    startSaturationDrag: () => {
      draggingSaturationRef.current = true;
    },
    endSaturationDrag,
    copy: asyncActions.copy,
    pickFromScreen: asyncActions.pickFromScreen,
  };
}

function ColorPickerSwatchButton({
  size,
  hasValue,
  canonical,
  className,
  style,
  ...props
}: Omit<React.ComponentProps<typeof Button>, "size"> & {
  size: ColorPickerResolvedProps["size"];
  hasValue: boolean;
  canonical: string;
}) {
  const sizeKey = size ?? "default";

  return (
    <Button
      variant="outline"
      size="icon-sm"
      {...props}
      className={cn(
        "relative shrink-0 overflow-hidden",
        size === "sm" && "size-7",
        size === "lg" && "size-9",
        className,
      )}
      style={{ ...CHECKERBOARD, ...style }}
    >
      {hasValue && (
        <span
          data-slot="color-picker-preview"
          aria-hidden="true"
          className={cn("block shrink-0", TRIGGER_PREVIEW_SIZES[sizeKey])}
          style={{ backgroundColor: canonical }}
        />
      )}
    </Button>
  );
}

function ColorPickerTriggerArea({
  resolved,
  core,
  triggerRef,
  openFromValue,
}: {
  resolved: ColorPickerResolvedProps;
  core: ReturnType<typeof useColorPickerCore>;
  triggerRef: React.RefObject<HTMLButtonElement | null>;
  openFromValue: () => void;
}) {
  const triggerLabel =
    resolved.label +
    (core.formatted ? ": " + core.formatted : ": choose a color");

  const ariaInvalid = resolved.invalid || !!core.errorText || undefined;

  const describedBy = getColorPickerDescribedBy(
    core.id,
    core.errorText,
    resolved.disabledReason,
  );

  if (resolved.children) {
    return (
      <PopoverTrigger
        ref={triggerRef}
        disabled={resolved.disabled}
        data-slot="color-picker-trigger"
        render={resolved.children}
        aria-label={triggerLabel}
        aria-invalid={ariaInvalid}
        aria-describedby={describedBy}
      />
    );
  }

  return (
    <div
      data-slot="color-picker-trigger-group"
      className="inline-flex max-w-full items-center gap-2"
    >
      <PopoverTrigger
        ref={triggerRef}
        disabled={resolved.disabled}
        data-slot="color-picker-trigger"
        aria-label={triggerLabel}
        aria-invalid={ariaInvalid}
        aria-describedby={describedBy}
        render={
          <ColorPickerSwatchButton
            size={resolved.size}
            hasValue={core.hasValue}
            canonical={core.canonical}
          />
        }
      />
      <Input
        data-slot="color-picker-trigger-value"
        size={TRIGGER_INPUT_SIZES[resolved.size ?? "default"]}
        value={core.formatted}
        readOnly
        disabled={resolved.disabled}
        aria-label={resolved.label + " value"}
        aria-haspopup="dialog"
        aria-expanded={core.popupOpen}
        aria-controls={core.popupOpen ? core.id + "-content" : undefined}
        placeholder="Choose color"
        className={cn(
          "min-w-0 font-mono text-base sm:text-xs",
          resolved.size === "lg" ? "w-32" : "w-24",
        )}
        onClick={openFromValue}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === "ArrowDown") {
            event.preventDefault();
            openFromValue();
          }
        }}
      />
    </div>
  );
}

function getColorCopyIcon(
  copyState: "error" | "idle" | "pending" | "success",
  reducedMotion: boolean,
) {
  if (copyState === "success")
    return <IconCheck aria-hidden="true" className="size-4" />;

  if (copyState === "pending") {
    return (
      <IconLoader2
        aria-hidden="true"
        className={cn("size-4", !reducedMotion && "animate-spin")}
      />
    );
  }

  return <IconCopy aria-hidden="true" className="size-4" />;
}

function getColorCopyLabel(
  copyState: "error" | "idle" | "pending" | "success",
) {
  if (copyState === "success") return "Copied";

  if (copyState === "error") return "Retry copy";

  return "Copy color";
}

function ColorPickerActionsRow({
  resolved,
  core,
  copy,
  pickFromScreen,
}: {
  resolved: ColorPickerResolvedProps;
  core: ReturnType<typeof useColorPickerCore>;
  copy: () => Promise<void>;
  pickFromScreen: () => Promise<void>;
}) {
  return (
    <div data-slot="color-picker-actions" className="flex flex-wrap gap-2">
      {resolved.showCopyButton && (
        <Button
          variant="outline"
          size="sm"
          disabled={
            resolved.disabled || !core.hasValue || core.copyState === "pending"
          }
          aria-busy={core.copyState === "pending" || undefined}
          onClick={() => {
            void copy();
          }}
        >
          {getColorCopyIcon(core.copyState, core.reducedMotion)}
          {getColorCopyLabel(core.copyState)}
        </Button>
      )}
      {core.eyedropperSupported && (
        <Button
          variant="outline"
          size="sm"
          disabled={resolved.disabled || resolved.readOnly || core.eyePending}
          aria-busy={core.eyePending || undefined}
          onClick={() => {
            void pickFromScreen();
          }}
        >
          <IconColorPicker aria-hidden="true" className="size-4" />
          {core.eyePending ? "Selecting…" : "Pick from screen"}
        </Button>
      )}
    </div>
  );
}

function ColorPickerFormatRow({
  resolved,
  core,
  actions,
}: {
  resolved: ColorPickerResolvedProps;
  core: ReturnType<typeof useColorPickerCore>;
  actions: ReturnType<typeof useColorPickerInteraction>;
}) {
  const formatLocked =
    resolved.format !== undefined && resolved.onFormatChange === undefined;

  const handleFormatChange = (next: string | string[]) => {
    if (Array.isArray(next)) return;
    const selected = FORMATS.find((item) => item.value === next)?.value;

    if (!selected) return;

    if (resolved.format === undefined) core.setInternalFormat(selected);
    resolved.onFormatChange?.(selected);
  };

  return (
    <div
      data-slot="color-picker-format-row"
      className={cn(
        formatLocked
          ? "min-w-0"
          : "grid grid-cols-[6.25rem_minmax(0,1fr)] items-start gap-2",
      )}
    >
      {!formatLocked && (
        // kira-kit-ignore spacing-scale: compact swatch-field stack gap
        <div className="flex min-w-0 flex-col gap-1.5">
          <label
            htmlFor={core.id + "-format"}
            className="block text-xs font-medium leading-4"
          >
            Format
          </label>
          <KiraSelect
            id={core.id + "-format"}
            options={FORMATS}
            value={core.colorFormat}
            onChange={handleFormatChange}
            disabled={resolved.disabled}
            clearable={false}
            size="sm"
            aria-label="Color format"
          />
        </div>
      )}
      <div className="min-w-0 flex-1">
        <ColorTextField
          id={core.id + "-value"}
          value={core.formatted}
          format={core.colorFormat}
          disabled={resolved.disabled}
          readOnly={resolved.readOnly}
          onCommit={actions.changeColor}
          onNotice={actions.report}
          onError={(message) => {
            actions.report(message);
            resolved.onError?.({ type: "format", message });
          }}
        />
      </div>
    </div>
  );
}

function ColorPickerContrastSection({
  color,
  canonical,
  showContrast,
  showBackgroundPreview,
}: {
  color: HsvaColor;
  canonical: string;
  showContrast: boolean;
  showBackgroundPreview: boolean;
}) {
  const contrasts = [
    { name: "white", color: "#ffffff" },
    { name: "black", color: "#000000" },
  ];

  return (
    <>
      {showContrast && (
        <div
          data-slot="color-picker-contrast"
          className="space-y-2 border-t pt-3 text-xs"
        >
          <p className="font-medium">Normal text contrast (AA ≥ 4.5:1)</p>
          {contrasts.map((background) => {
            const ratio = getContrastRatio(color, background.color) ?? 1;

            return (
              <p key={background.name} className="flex justify-between gap-2">
                <span>On {background.name}</span>
                <span className="tabular-nums">
                  {ratio.toFixed(2)}:1 · {ratio >= 4.5 ? "Pass" : "Fail"}
                </span>
              </p>
            );
          })}
        </div>
      )}
      {showBackgroundPreview && (
        <div
          data-slot="color-picker-background-preview"
          className="grid grid-cols-2 overflow-hidden rounded-md border"
        >
          {contrasts.map((background) => (
            <div
              key={background.name}
              className="p-3 text-center text-sm"
              style={{ backgroundColor: background.color, color: canonical }}
            >
              Text sample
            </div>
          ))}
        </div>
      )}
    </>
  );
}

// oxlint-disable-next-line eslint/max-lines-per-function, eslint/complexity, sonarjs/cognitive-complexity -- Pure compound JSX view: keeping related labels, controls, and conditional styling together makes the markup easier to review than further fragment extraction.
function ColorPickerPopoverContent({
  resolved,
  core,
  actions,
}: {
  resolved: ColorPickerResolvedProps;
  core: ReturnType<typeof useColorPickerCore>;
  actions: ReturnType<typeof useColorPickerInteraction>;
}) {
  const allSwatches = resolved.hideDefaultSwatches
    ? [...resolved.swatches]
    : [...DEFAULT_SWATCHES, ...resolved.swatches];

  return (
    <PopoverContent
      id={core.id + "-content"}
      data-slot="color-picker-content"
      align="start"
      className={cn(
        "w-85 max-w-[calc(100vw-2rem)] space-y-3 p-4",
        resolved.contentClassName,
      )}
    >
      <PopoverTitle className="sr-only">{resolved.label}</PopoverTitle>
      <div
        data-slot="color-picker-saturation"
        aria-hidden="true"
        className="relative overflow-hidden rounded-md border"
        inert={resolved.disabled || resolved.readOnly || undefined}
        onPointerDown={actions.startSaturationDrag}
        onPointerUp={actions.endSaturationDrag}
        onPointerCancel={actions.endSaturationDrag}
      >
        <Saturation
          hsva={core.picker.colorHsv}
          onChange={(next) =>
            actions.changeColor(
              { ...core.picker.colorHsv, ...next, a: core.picker.alpha },
              { recordRecent: false },
            )
          }
          style={{ width: "100%", height: "auto", aspectRatio: "2 / 1" }}
        />
      </div>
      <ColorSliders
        color={core.picker.colorHsv}
        showAlpha={resolved.showAlpha}
        disabled={resolved.disabled}
        readOnly={resolved.readOnly}
        onChange={(color) =>
          actions.changeColor(color, { recordRecent: false })
        }
        onCommit={actions.commitRecentColor}
      />
      <ColorPickerActionsRow
        resolved={resolved}
        core={core}
        copy={actions.copy}
        pickFromScreen={actions.pickFromScreen}
      />
      <ColorPickerFormatRow resolved={resolved} core={core} actions={actions} />
      {resolved.readOnly && (
        <p className="text-xs text-muted-foreground">
          Read only. You can inspect and copy this color.
        </p>
      )}
      <ColorSwatches
        title="Palette"
        colors={allSwatches}
        current={core.hasValue ? core.picker.colorHsv : null}
        disabled={resolved.disabled || resolved.readOnly}
        onSelect={actions.changeColor}
      />
      <ColorSwatches
        title="Recent colors"
        colors={core.picker.recentColors}
        current={core.hasValue ? core.picker.colorHsv : null}
        disabled={resolved.disabled || resolved.readOnly}
        singleRow
        onSelect={actions.changeColor}
      />
      {resolved.showHarmonies &&
        core.picker.harmonies.map((group) => (
          <ColorSwatches
            key={group.name}
            title={group.name}
            colors={group.colors}
            current={core.hasValue ? core.picker.colorHsv : null}
            disabled={resolved.disabled || resolved.readOnly}
            onSelect={(color) =>
              actions.changeColor({ ...color, a: core.picker.alpha })
            }
          />
        ))}
      {core.hasValue && (
        <ColorPickerContrastSection
          color={core.picker.colorHsv}
          canonical={core.canonical}
          showContrast={!resolved.hideContrastRatio}
          showBackgroundPreview={resolved.showBackgroundPreview}
        />
      )}
      {core.visibleFeedback && (
        <p
          data-slot="color-picker-feedback"
          className="wrap-anywhere text-xs text-muted-foreground"
        >
          {core.visibleFeedback}
        </p>
      )}
    </PopoverContent>
  );
}

function ColorPickerStatusFields({
  resolved,
  core,
  triggerRef,
}: {
  resolved: ColorPickerResolvedProps;
  core: ReturnType<typeof useColorPickerCore>;
  triggerRef: React.RefObject<HTMLButtonElement | null>;
}) {
  return (
    <>
      {resolved.name && (
        <input
          data-slot="color-picker-form-value"
          className="sr-only pointer-events-none"
          type="text"
          tabIndex={-1}
          aria-hidden="true"
          name={resolved.name}
          value={core.canonical}
          disabled={resolved.disabled}
          required={resolved.required}
          onChange={() => {}}
          onInvalid={(event) => {
            event.preventDefault();
            core.setRequiredError(true);
            triggerRef.current?.focus();
          }}
        />
      )}
      {core.errorText && (
        <p
          id={core.id + "-error"}
          data-slot="color-picker-error"
          className="wrap-anywhere text-xs text-destructive"
        >
          {core.errorText}
        </p>
      )}
      {resolved.disabledReason && (
        <p
          id={core.id + "-reason"}
          data-slot="color-picker-disabled-reason"
          className="wrap-anywhere text-xs text-muted-foreground"
        >
          {resolved.disabledReason}
        </p>
      )}
      {resolved.announceFeedback && (
        <span
          data-slot="color-picker-live-status"

          // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- This existing live region preserves its block layout and div ref contract; output introduces form-associated semantics.
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className="sr-only"
        >
          {core.feedback}
        </span>
      )}
    </>
  );
}

const ColorPicker = React.forwardRef<HTMLDivElement, ColorPickerProps>(
  (componentProps, ref) => {
    const props = omitComponentProps(
      componentProps,
      COLOR_PICKER_COMPOSITION_KEYS,
    );

    const resolved = resolveComponentDefaults(
      componentProps,
      COLOR_PICKER_DEFAULTS,
    );

    const rootRef = React.useRef<HTMLDivElement | null>(null);
    const triggerRef = React.useRef<HTMLButtonElement | null>(null);
    const core = useColorPickerCore(resolved);

    const actions = useColorPickerInteraction(
      resolved,
      core,
      () => rootRef.current,
    );

    const attachRoot = (element: HTMLDivElement | null) => {
      rootRef.current = element;

      if (isFunctionProp(ref)) return ref(element);

      if (ref) ref.current = element;
    };

    const openFromValue = () => {
      if (!resolved.disabled && !core.popupOpen) triggerRef.current?.click();
    };

    return (
      <div
        ref={attachRoot}
        data-slot="color-picker"
        data-disabled={resolved.disabled || undefined}
        data-readonly={resolved.readOnly || undefined}
        data-invalid={resolved.invalid || !!core.errorText || undefined}
        className={cn(
          colorPickerVariants({
            size: resolved.size,
            className: resolved.className,
          }),
        )}
        {...props}
      >
        <Popover open={core.popupOpen} onOpenChange={actions.changeOpen}>
          <ColorPickerTriggerArea
            resolved={resolved}
            core={core}
            triggerRef={triggerRef}
            openFromValue={openFromValue}
          />
          <ColorPickerPopoverContent
            resolved={resolved}
            core={core}
            actions={actions}
          />
        </Popover>
        <ColorPickerStatusFields
          resolved={resolved}
          core={core}
          triggerRef={triggerRef}
        />
      </div>
    );
  },
);

ColorPicker.displayName = "ColorPicker";

type ColorCopyKind = "css" | "dtcg";

type ColorCopyState =
  | { status: "idle" }
  | { status: "pending"; kind: ColorCopyKind }
  | { status: "success"; kind: ColorCopyKind }
  | { status: "error"; kind: ColorCopyKind; message: string };

interface KiraColorPickerProps extends Omit<
  ColorPickerProps,
  "hideContrastRatio" | "showCopyButton" | "announceFeedback"
> {
  /** Contrast requires the real, opaque surface behind the foreground. */
  background: ColorInput;
  textSize?: "normal" | "large";
  contrastLevel?: "AA" | "AAA";
  showAccessibleSuggestion?: boolean;
  tokenName?: string;
  showTokenPreview?: boolean;
  /** Optional clipboard adapter. Completion, failure and cancellation are caller-owned. */
  copyText?: (text: string, signal: AbortSignal) => Promise<void>;
}

type KiraColorPickerResolvedProps = ReturnType<
  typeof resolveComponentDefaults<
    KiraColorPickerProps,
    typeof KIRA_COLOR_PICKER_DEFAULTS
  >
>;

async function writeColorClipboard(
  text: string,
  signal: AbortSignal,
): Promise<void> {
  if (signal.aborted) throw new DOMException("Copy cancelled", "AbortError");

  if (typeof navigator === "undefined" || !navigator.clipboard)
    throw new Error(
      "Clipboard access is unavailable. Select and copy the token text.",
    );
  await navigator.clipboard.writeText(text);
}

function buildKiraColorExport(
  color: HsvaColor | null,
  selectedFormat: ColorFormat,
  tokenName: string,
  showAlpha: boolean | undefined,
) {
  if (!color)
    return { css: "", dtcg: "", error: "Choose a valid color to export." };

  try {
    const dtcg = serializeColorToken(tokenName, color);

    return {
      css:
        "--" +
        tokenName.replaceAll(".", "-") +
        ": " +
        formatColor(color, selectedFormat, showAlpha || color.a < 1) +
        ";",
      dtcg,
      error: "",
    };
  } catch (cause) {
    return {
      css: "",
      dtcg: "",
      error:
        cause instanceof Error ? cause.message : "Enter a valid token name.",
    };
  }
}

function isTokenCopyCurrent(
  mountedRef: React.RefObject<boolean>,
  controller: AbortController,
  operationRef: React.RefObject<AbortController | null>,
) {
  return (
    mountedRef.current &&
    !controller.signal.aborted &&
    operationRef.current === controller
  );
}

function reportTokenCopyError({
  mountedRef,
  controller,
  operationRef,
  errorMessage,
  setCopyState,
  kind,
  report,
  onError,
}: {
  mountedRef: React.RefObject<boolean>;
  controller: AbortController;
  operationRef: React.RefObject<AbortController | null>;
  errorMessage: string;
  setCopyState: React.Dispatch<React.SetStateAction<ColorCopyState>>;
  kind: ColorCopyKind;
  report: (message: string) => void;
  onError: KiraColorPickerProps["onError"];
}) {
  if (!isTokenCopyCurrent(mountedRef, controller, operationRef)) return;
  setCopyState({ status: "error", kind, message: errorMessage });
  report(errorMessage);
  onError?.({ type: "clipboard", message: errorMessage });
}

const TOKEN_COPY_LABELS = {
  css: "CSS variable",
  dtcg: "DTCG color token",
} as const;

async function runTokenCopy({
  kind,
  disabled,
  exportValue,
  operationRef,
  resetTimerRef,
  mountedRef,
  copyText,
  setCopyState,
  report,
  onError,
}: {
  kind: ColorCopyKind;
  disabled: boolean;
  exportValue: ReturnType<typeof buildKiraColorExport>;
  operationRef: React.RefObject<AbortController | null>;
  resetTimerRef: React.RefObject<ReturnType<typeof setTimeout> | null>;
  mountedRef: React.RefObject<boolean>;
  copyText: (text: string, signal: AbortSignal) => Promise<void>;
  setCopyState: React.Dispatch<React.SetStateAction<ColorCopyState>>;
  report: (message: string) => void;
  onError: KiraColorPickerProps["onError"];
}) {
  if (disabled || exportValue.error || operationRef.current) return;
  const controller = new AbortController();
  operationRef.current = controller;

  if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
  setCopyState({ status: "pending", kind });
  report(`Copying ${TOKEN_COPY_LABELS[kind]}…`);

  try {
    await copyText(exportValue[kind], controller.signal);

    if (!isTokenCopyCurrent(mountedRef, controller, operationRef)) return;
    setCopyState({ status: "success", kind });
    report(`${TOKEN_COPY_LABELS[kind]} copied.`);
    resetTimerRef.current = setTimeout(
      () => setCopyState({ status: "idle" }),
      2000,
    );
  } catch (cause) {
    reportTokenCopyError({
      mountedRef,
      controller,
      operationRef,
      errorMessage:
        cause instanceof Error
          ? cause.message
          : "Copy failed. Retry or select the token text and copy it manually.",
      setCopyState,
      kind,
      report,
      onError,
    });
  } finally {
    if (operationRef.current === controller) operationRef.current = null;
  }
}

function resolveKiraContrastMetrics({
  resolved,
  selected,
  internalFormat,
  showAlpha,
}: {
  resolved: KiraColorPickerResolvedProps;
  selected: ColorInput;
  internalFormat: ColorFormat;
  showAlpha: boolean | undefined;
}) {
  const color = parseColor(selected);
  const backgroundColor = parseColor(resolved.background);
  const selectedFormat = resolved.format ?? internalFormat;
  const target = CONTRAST_TARGETS[resolved.contrastLevel][resolved.textSize];
  const ratio = color ? getContrastRatio(color, resolved.background) : null;
  const passes = ratio !== null && ratio >= target;

  const suggestion =
    resolved.showAccessibleSuggestion && color && ratio !== null && !passes
      ? findAccessibleColor(color, resolved.background, target)
      : null;

  const canonical = color
    ? formatColor(color, selectedFormat, showAlpha || color.a < 1)
    : "";

  return {
    color,
    backgroundColor,
    selectedFormat,
    target,
    ratio,
    passes,
    suggestion,
    canonical,
  };
}

function useKiraColorPickerState(
  resolved: KiraColorPickerResolvedProps,
  showAlpha: boolean | undefined,
) {
  const [internal, setInternal] = React.useState<ColorInput>(() =>
    parseColor(resolved.defaultValue)
      ? initialColor(resolved.defaultValue, resolved.defaultAlpha)
      : "",
  );

  const [internalFormat, setInternalFormat] = React.useState<ColorFormat>(
    resolved.defaultFormat ?? resolved.type ?? "hex",
  );

  const [copyState, setCopyState] = React.useState<ColorCopyState>({
    status: "idle",
  });

  const [feedback, setFeedback] = React.useState("");
  const id = React.useId();
  const reducedMotion = useReducedMotion();
  const selected = resolved.value ?? internal;

  const metrics = resolveKiraContrastMetrics({
    resolved,
    selected,
    internalFormat,
    showAlpha,
  });

  const exportValue = React.useMemo(
    () =>
      buildKiraColorExport(
        metrics.color,
        metrics.selectedFormat,
        resolved.tokenName,
        showAlpha,
      ),
    [metrics.color, metrics.selectedFormat, resolved.tokenName, showAlpha],
  );

  const exportKey =
    exportValue.css + "\n" + exportValue.dtcg + "\n" + resolved.disabled;

  const [previousExportKey, setPreviousExportKey] = React.useState(exportKey);

  if (previousExportKey !== exportKey) {
    setPreviousExportKey(exportKey);

    if (copyState.status !== "idle") {
      setCopyState({ status: "idle" });
      setFeedback("");
    }
  }

  return {
    setInternal,
    setInternalFormat,
    copyState,
    setCopyState,
    feedback,
    setFeedback,
    id,
    reducedMotion,
    selected,
    exportValue,
    exportKey,
    ...metrics,
  };
}

function useKiraColorPickerEffects({
  resolved,
  state,
  onGetRoot,
  operationRef,
  resetTimerRef,
  mountedRef,
}: {
  resolved: KiraColorPickerResolvedProps;
  state: ReturnType<typeof useKiraColorPickerState>;
  onGetRoot: () => HTMLDivElement | null;
  operationRef: React.RefObject<AbortController | null>;
  resetTimerRef: React.RefObject<ReturnType<typeof setTimeout> | null>;
  mountedRef: React.RefObject<boolean>;
}) {
  const resetForm = React.useEffectEvent(() => {
    operationRef.current?.abort();
    operationRef.current = null;

    if (resolved.value === undefined)
      state.setInternal(
        parseColor(resolved.defaultValue)
          ? initialColor(resolved.defaultValue, resolved.defaultAlpha)
          : "",
      );
    state.setCopyState({ status: "idle" });
  });

  React.useEffect(
    () => () => {
      operationRef.current?.abort();
      operationRef.current = null;

      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    },
    [state.exportKey, resetTimerRef, operationRef],
  );

  const resolveForm = React.useEffectEvent(() => onGetRoot()?.closest("form"));

  React.useEffect(() => {
    const form = resolveForm();
    const reset = () => resetForm();
    form?.addEventListener("reset", reset);

    return () => form?.removeEventListener("reset", reset);
  }, []);

  React.useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
      operationRef.current?.abort();
      operationRef.current = null;

      // oxlint-disable-next-line react-hooks/exhaustive-deps -- Cleanup must cancel the latest pending operation or timer stored in this stable ref, including work started after effect setup.
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    };
  }, [resetTimerRef, mountedRef, operationRef]);
}

function useKiraColorPickerActions({
  resolved,
  state,
  onGetRoot,
  onFocusCopyButton,
}: {
  resolved: KiraColorPickerResolvedProps;
  state: ReturnType<typeof useKiraColorPickerState>;
  onGetRoot: () => HTMLDivElement | null;
  onFocusCopyButton: () => void;
}) {
  const operationRef = React.useRef<AbortController | null>(null);

  const resetTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  const mountedRef = React.useRef(true);

  const report = (message: string) => {
    state.setFeedback(message);
    resolved.onFeedback?.(message);
  };

  useKiraColorPickerEffects({
    resolved,
    state,
    onGetRoot,
    operationRef,
    resetTimerRef,
    mountedRef,
  });

  const change = (nextValue: ColorPickerValue) => {
    if (resolved.disabled || resolved.readOnly) return;
    operationRef.current?.abort();
    operationRef.current = null;

    if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    state.setCopyState({ status: "idle" });

    if (resolved.value === undefined) state.setInternal(nextValue.hsv);
    resolved.onValueChange?.(nextValue);
  };

  const changeFormat = (nextFormat: ColorFormat) => {
    if (resolved.format === undefined) state.setInternalFormat(nextFormat);
    resolved.onFormatChange?.(nextFormat);
  };

  const copy = (kind: ColorCopyKind) =>
    runTokenCopy({
      kind,
      disabled: resolved.disabled,
      exportValue: state.exportValue,
      operationRef,
      resetTimerRef,
      mountedRef,
      copyText: resolved.copyText,
      setCopyState: state.setCopyState,
      report,
      onError: resolved.onError,
    });

  const cancelCopy = () => {
    operationRef.current?.abort();
    operationRef.current = null;
    state.setCopyState({ status: "idle" });
    report("Copy cancelled. You can retry.");
    onFocusCopyButton();
  };

  return {
    report,
    change,
    changeFormat,
    copy,
    cancelCopy,
    applySuggestion: (nextValue: ColorPickerValue) => {
      change(nextValue);
      report("Suggested color applied for this background and text category.");
    },
  };
}

function KiraColorPickerPreview({
  backgroundColor,
  canonical,
  textSize,
}: {
  backgroundColor: HsvaColor | null;
  canonical: string;
  textSize: "normal" | "large";
}) {
  if (!backgroundColor) {
    return (
      <p className="text-sm text-muted-foreground">
        Choose a color and supply an opaque background to evaluate contrast.
      </p>
    );
  }

  return (
    <div
      data-slot="kira-color-picker-text-preview"
      className="rounded-md border p-4"
      style={{
        backgroundColor: formatColor(backgroundColor, "hex"),
        color: canonical,
      }}
    >
      <span
        className={cn("block", textSize === "large" ? "text-2xl" : "text-sm")}
      >
        The next chapter starts here.
      </span>
    </div>
  );
}

function KiraColorPickerSuggestion({
  suggestion,
  disabled,
  onApply,
}: {
  suggestion: ReturnType<typeof findAccessibleColor>;
  disabled: boolean;
  onApply: (color: ColorPickerValue) => void;
}) {
  if (!suggestion) {
    return (
      <p className="text-xs text-muted-foreground">
        No lightness adjustment meets this target at the current opacity.
        Increase opacity or change the background.
      </p>
    );
  }

  return (
    <Button
      variant="outline"
      size="sm"
      disabled={disabled}
      onClick={() => onApply(colorValue(suggestion))}
    >
      Use accessible suggestion
    </Button>
  );
}

function KiraColorPickerContrast({
  resolved,
  state,
  onApplySuggestion,
}: {
  resolved: KiraColorPickerResolvedProps;
  state: ReturnType<typeof useKiraColorPickerState>;
  onApplySuggestion: (color: ColorPickerValue) => void;
}) {
  const previewBackground =
    state.backgroundColor?.a === 1 && state.color
      ? state.backgroundColor
      : null;

  return (
    <div data-slot="kira-color-picker-contrast" className="space-y-2">
      <p className="text-sm font-medium">Contrast on your background</p>
      <KiraColorPickerPreview
        backgroundColor={previewBackground}
        canonical={state.canonical}
        textSize={resolved.textSize}
      />
      {state.ratio !== null && (
        <p className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
          <span
            data-slot="kira-color-picker-contrast-ratio"
            className="font-medium tabular-nums"
          >
            {state.ratio.toFixed(2)}:1
          </span>
          <span>
            {state.passes ? "Pass" : "Fail"} · {resolved.contrastLevel}{" "}
            {resolved.textSize} text · requires {state.target}:1
          </span>
        </p>
      )}
      {resolved.showAccessibleSuggestion &&
        state.ratio !== null &&
        !state.passes && (
          <KiraColorPickerSuggestion
            suggestion={state.suggestion}
            disabled={resolved.disabled || resolved.readOnly}
            onApply={onApplySuggestion}
          />
        )}
    </div>
  );
}

function getTokenCopyIcon(
  pending: boolean,
  copied: boolean,
  reducedMotion: boolean,
) {
  if (pending) {
    return (
      <IconLoader2
        aria-hidden="true"
        className={cn("size-4", !reducedMotion && "animate-spin")}
      />
    );
  }

  if (copied) return <IconCheck aria-hidden="true" className="size-4" />;

  return <IconCopy aria-hidden="true" className="size-4" />;
}

function getTokenCopyLabel(
  copied: boolean,
  failed: boolean,
  kind: ColorCopyKind,
) {
  if (copied) return "Copied";

  if (failed) return "Retry copy";

  return kind === "css" ? "Copy CSS variable" : "Copy DTCG token";
}

function KiraColorPickerExport({
  resolved,
  state,
  copyButtonRef,
  onCopy,
  onCancel,
}: {
  resolved: KiraColorPickerResolvedProps;
  state: ReturnType<typeof useKiraColorPickerState>;
  copyButtonRef: React.RefObject<HTMLButtonElement | null>;
  onCopy: (kind: ColorCopyKind) => Promise<void>;
  onCancel: () => void;
}) {
  return (
    <div
      data-slot="kira-color-picker-export"
      className="space-y-2 border-t pt-3"
    >
      <p className="wrap-anywhere text-sm font-medium">
        Token: {resolved.tokenName || "Enter a token name"}
      </p>
      {state.exportValue.error && (
        <p id={state.id + "-export-error"} className="text-xs text-destructive">
          {state.exportValue.error}
        </p>
      )}
      {resolved.showTokenPreview && !state.exportValue.error && (
        <pre
          data-slot="kira-color-picker-token-preview"

          // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- The bounded scroll region is keyboard focusable so users can scroll and select its content without a pointer.
          tabIndex={0}
          aria-label="DTCG color token JSON"
          className="max-h-48 overflow-auto rounded-md bg-muted p-3 text-xs"
        >
          {state.exportValue.dtcg}
        </pre>
      )}
      <div className="flex flex-wrap gap-2">
        {(["css", "dtcg"] as const).map((kind, index) => {
          const active =
            "kind" in state.copyState && state.copyState.kind === kind;

          const pending = active && state.copyState.status === "pending";
          const copied = active && state.copyState.status === "success";
          const failed = active && state.copyState.status === "error";

          return (
            <Button
              key={kind}
              ref={index === 0 ? copyButtonRef : undefined}
              variant="outline"
              size="sm"
              disabled={
                resolved.disabled ||
                !!state.exportValue.error ||
                state.copyState.status === "pending"
              }
              focusableWhenDisabled
              aria-describedby={
                state.exportValue.error ? state.id + "-export-error" : undefined
              }
              aria-busy={pending || undefined}
              onClick={() => {
                void onCopy(kind);
              }}
            >
              {getTokenCopyIcon(pending, copied, state.reducedMotion)}
              {getTokenCopyLabel(copied, failed, kind)}
            </Button>
          );
        })}
        {state.copyState.status === "pending" && (
          <Button variant="ghost" size="sm" onClick={onCancel}>
            Cancel copy
          </Button>
        )}
      </div>
    </div>
  );
}

const KiraColorPicker = React.forwardRef<HTMLDivElement, KiraColorPickerProps>(
  (componentProps, ref) => {
    const props = omitComponentProps(
      componentProps,
      KIRA_COLOR_PICKER_COMPOSITION_KEYS,
    );

    const resolved = resolveComponentDefaults(
      componentProps,
      KIRA_COLOR_PICKER_DEFAULTS,
    );

    const rootRef = React.useRef<HTMLDivElement | null>(null);
    const copyButtonRef = React.useRef<HTMLButtonElement | null>(null);
    const state = useKiraColorPickerState(resolved, props.showAlpha);

    const actions = useKiraColorPickerActions({
      resolved,
      state,
      onGetRoot: () => rootRef.current,
      onFocusCopyButton: () => copyButtonRef.current?.focus(),
    });

    const attachRoot = (element: HTMLDivElement | null) => {
      rootRef.current = element;

      if (isFunctionProp(ref)) return ref(element);

      if (ref) ref.current = element;
    };

    return (
      <div
        ref={attachRoot}
        data-slot="kira-color-picker"
        className={cn(
          colorPickerVariants({ size: resolved.size }),
          "w-full max-w-md gap-4",
          resolved.className,
        )}
      >
        <ColorPicker
          {...props}
          value={state.selected}
          defaultValue={resolved.defaultValue}
          defaultAlpha={resolved.defaultAlpha}
          format={state.selectedFormat}
          onFormatChange={
            resolved.format !== undefined &&
            resolved.onFormatChange === undefined
              ? undefined
              : actions.changeFormat
          }
          onValueChange={actions.change}
          onError={resolved.onError}
          onFeedback={actions.report}
          disabled={resolved.disabled}
          readOnly={resolved.readOnly}
          size={resolved.size}
          hideContrastRatio
          showCopyButton={false}
          announceFeedback={false}
        />
        <KiraColorPickerContrast
          resolved={resolved}
          state={state}
          onApplySuggestion={actions.applySuggestion}
        />
        <KiraColorPickerExport
          resolved={resolved}
          state={state}
          copyButtonRef={copyButtonRef}
          onCopy={actions.copy}
          onCancel={actions.cancelCopy}
        />
        <p
          data-slot="kira-color-picker-status"

          // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- This existing live region preserves its block layout and div ref contract; output introduces form-associated semantics.
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className="min-h-5 wrap-anywhere text-xs text-muted-foreground"
        >
          {state.feedback}
        </p>
      </div>
    );
  },
);

KiraColorPicker.displayName = "KiraColorPicker";

export { ColorPicker, KiraColorPicker, colorPickerVariants };

export type {
  ColorPickerProps,
  KiraColorPickerProps,
  ColorPickerError,
  ColorCopyState,
};

export type {
  ColorInput,
  ColorFormat,
  ColorPickerValue,
  ColorHarmony,
  OklchColor,
} from "@/lib/color-picker";

export {
  getColorAsHsva,
  rgbaToOklch,
  oklchToRgba,
  hslaToHsva,
} from "@/lib/color-picker";
