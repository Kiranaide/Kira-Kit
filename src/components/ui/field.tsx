"use client";

import * as React from "react";
import {
  isFunctionProp,
  isNumberProp,
  isStringProp,
  withOccurrenceKeys,
} from "@/lib/component-utils";
import { Field as FieldPrimitive } from "@base-ui/react/field";
import { Fieldset as FieldsetPrimitive } from "@base-ui/react/fieldset";
import { IconAlertCircle, IconCheck, IconLoader2 } from "@tabler/icons-react";
import type { AnyFieldApi } from "@tanstack/react-form";
import { cva, type VariantProps } from "class-variance-authority";
import { z, type ZodType } from "zod";

import { cn } from "cn";
import { Input, type InputProps } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";

const fieldValidationIcons = {
  valid: IconCheck,
  invalid: IconAlertCircle,
  validating: IconLoader2,
};

// SAFETY: TanStack's public AnyFieldApi is the adapter boundary; only these
// operations are used. The field's own validators retain their value types.
type FieldApiLike = Pick<
  AnyFieldApi,
  "name" | "state" | "handleChange" | "handleBlur" | "setValue" | "getValue"
>;

interface FieldContextValue {
  id: string;
  descriptionId: string;
  errorId: string;
  disabled?: boolean;
  required?: boolean;
  readOnly?: boolean;
  invalid?: boolean;
  touched?: boolean;
  dirty?: boolean;
  validating?: boolean;
}

const FieldContext = React.createContext<FieldContextValue | null>(null);

function useFieldContext() {
  return React.useContext(FieldContext);
}

const fieldVariants = cva("group/field flex min-w-0 w-full gap-2", {
  variants: {
    orientation: {
      vertical: "flex-col",
      horizontal:
        "flex-row items-start [&>[data-slot=field-label]]:shrink-0 [&>[data-slot=field-label]]:pt-2",
      responsive:
        "flex-col @md/field-group:flex-row @md/field-group:items-start @md/field-group:[&>[data-slot=field-label]]:w-1/3 @md/field-group:[&>[data-slot=field-label]]:shrink-0 @md/field-group:[&>[data-slot=field-label]]:pt-2",
    },
  },
  defaultVariants: { orientation: "vertical" },
});

const fieldControlVariants = cva(
  "flex min-w-0 w-full rounded-lg border border-input bg-background px-4 py-1 text-base text-foreground shadow-xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 read-only:bg-muted/50 aria-invalid:border-destructive aria-invalid:focus-visible:ring-destructive sm:text-sm",
);

interface FieldProps
  extends
    Omit<FieldPrimitive.Root.Props, "className">,
    VariantProps<typeof fieldVariants> {
  className?: string;
  required?: boolean;
  readOnly?: boolean;
  validating?: boolean;
  disabledReason?: React.ReactNode;
}

function Field({
  className,
  orientation = "vertical",
  required,
  readOnly,
  validating,
  disabledReason,
  id,
  disabled,
  invalid,
  dirty,
  touched,
  children,
  ...props
}: FieldProps) {
  const generatedId = React.useId();
  const rootId = id ?? generatedId;

  const context: FieldContextValue = {
    id: `${rootId}-control`,
    descriptionId: `${rootId}-description`,
    errorId: `${rootId}-error`,
    disabled,
    required,
    readOnly,
    invalid,
    dirty,
    touched,
    validating,
  };

  return (
    <FieldContext.Provider value={context}>
      <FieldPrimitive.Root
        {...props}
        id={rootId}
        disabled={disabled}
        invalid={invalid}
        dirty={dirty}
        touched={touched}

        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- This composite div groups controls or content without introducing fieldset form behavior, default styling, or a different public ref element.
        role="group"
        data-slot="field"
        data-orientation={orientation}
        data-required={required || undefined}
        data-readonly={readOnly || undefined}
        data-validating={validating || undefined}
        className={cn(fieldVariants({ orientation }), className)}
      >
        {children}
        {disabled && disabledReason && (
          <FieldDescription data-slot="field-disabled-reason">
            {disabledReason}
          </FieldDescription>
        )}
      </FieldPrimitive.Root>
    </FieldContext.Provider>
  );
}

type FieldSetProps = Omit<FieldsetPrimitive.Root.Props, "className"> & {
  className?: string;
};

function FieldSet({ className, ...props }: FieldSetProps) {
  return (
    <FieldsetPrimitive.Root
      data-slot="field-set"
      className={cn("flex min-w-0 flex-col gap-6", className)}
      {...props}
    />
  );
}

interface FieldLegendProps extends Omit<
  FieldsetPrimitive.Legend.Props,
  "className"
> {
  className?: string;
  variant?: "legend" | "label";
  showRequired?: boolean;
  requiredIndicator?: React.ReactNode;
}

function FieldLegend({
  className,
  variant = "legend",
  showRequired,
  requiredIndicator = "*",
  children,
  ...props
}: FieldLegendProps) {
  return (
    <FieldsetPrimitive.Legend
      data-slot="field-legend"
      data-variant={variant}
      className={cn(
        "mb-2 font-medium leading-snug data-[variant=label]:text-sm data-[variant=legend]:text-base",
        className,
      )}
      {...props}
    >
      {children}
      {showRequired && (
        <span
          data-slot="field-required"
          className="ms-1 text-destructive"
          aria-hidden="true"
        >
          {requiredIndicator}
        </span>
      )}
    </FieldsetPrimitive.Legend>
  );
}

interface FieldGroupProps extends React.ComponentProps<"div"> {
  variant?: "default" | "outline";
}

function FieldGroup({
  className,
  variant = "default",
  ...props
}: FieldGroupProps) {
  return (
    <div
      data-slot="field-group"
      data-variant={variant}
      className={cn(
        "group/field-group @container/field-group flex min-w-0 w-full flex-col gap-6",
        variant === "outline" && "rounded-lg border border-input p-4",
        className,
      )}
      {...props}
    />
  );
}

function FieldContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="field-content"
      className={cn("flex min-w-0 flex-1 flex-col gap-2", className)}
      {...props}
    />
  );
}

interface FieldLabelProps extends Omit<
  FieldPrimitive.Label.Props,
  "className"
> {
  className?: string;
  showRequired?: boolean;
  requiredIndicator?: React.ReactNode;
}

function FieldLabel({
  className,
  showRequired,
  requiredIndicator = "*",
  children,
  ...props
}: FieldLabelProps) {
  const context = useFieldContext();

  return (
    <FieldPrimitive.Label
      data-slot="field-label"
      className={cn(
        "flex min-w-0 w-fit items-start gap-1 text-sm font-medium leading-snug wrap-anywhere data-disabled:cursor-not-allowed data-disabled:opacity-50",
        className,
      )}
      {...props}
    >
      {children}
      {(showRequired ?? context?.required) && (
        <span
          data-slot="field-required"
          className="shrink-0 text-destructive"
          aria-hidden="true"
        >
          {requiredIndicator}
        </span>
      )}
    </FieldPrimitive.Label>
  );
}

interface FieldTitleProps extends React.ComponentProps<"div"> {
  showRequired?: boolean;
  requiredIndicator?: React.ReactNode;
}

function FieldTitle({
  className,
  showRequired,
  requiredIndicator = "*",
  children,
  ...props
}: FieldTitleProps) {
  const context = useFieldContext();

  return (
    <div
      data-slot="field-title"
      className={cn(
        "flex min-w-0 items-start gap-1 text-sm font-medium leading-snug wrap-anywhere",
        className,
      )}
      {...props}
    >
      {children}
      {(showRequired ?? context?.required) && (
        <span
          data-slot="field-required"
          className="text-destructive"
          aria-hidden="true"
        >
          {requiredIndicator}
        </span>
      )}
    </div>
  );
}

type FieldItemProps = Omit<FieldPrimitive.Item.Props, "className"> & {
  className?: string;
};

function FieldItem({ className, ...props }: FieldItemProps) {
  return (
    <FieldPrimitive.Item
      data-slot="field-item"
      className={cn("flex min-w-0 items-start gap-3", className)}
      {...props}
    />
  );
}

type FieldDescriptionProps = Omit<
  FieldPrimitive.Description.Props,
  "className"
> & { className?: string };

function FieldDescription({ className, ...props }: FieldDescriptionProps) {
  return (
    <FieldPrimitive.Description
      data-slot="field-description"
      className={cn(
        "text-sm leading-relaxed text-muted-foreground wrap-anywhere [&>a]:underline [&>a]:underline-offset-4 [&>a:hover]:text-foreground",
        className,
      )}
      {...props}
    />
  );
}

const FieldHelperText = FieldDescription;

type FieldControlProps = Omit<FieldPrimitive.Control.Props, "className"> & {
  className?: string;
};

function FieldControl({
  className,
  disabled,
  required,
  readOnly,
  ...props
}: FieldControlProps) {
  const context = useFieldContext();

  return (
    <FieldPrimitive.Control
      data-slot="field-control"
      className={cn(fieldControlVariants(), "min-h-9", className)}
      disabled={disabled || context?.disabled}
      required={required ?? context?.required}
      readOnly={readOnly ?? context?.readOnly}
      {...props}
    />
  );
}

interface FieldCharacterCountProps extends React.ComponentProps<"span"> {
  current: number;
  max: number;
  warningThreshold?: number;
  showOnlyNearLimit?: boolean;
  announce?: boolean;
}

function getCharacterCountFeedback(
  count: number,
  limit: number,
  isError: boolean,
  isWarning: boolean,
) {
  if (isError) {
    return {
      prefix: "Over limit · ",
      announcement: `Character limit exceeded. Shorten your text to ${limit} characters.`,
    };
  }

  if (count === limit) {
    return {
      prefix: isWarning ? "Near limit · " : "",
      announcement: `The ${limit} character limit has been reached.`,
    };
  }

  if (isWarning) {
    return {
      prefix: "Near limit · ",
      announcement: `Approaching the ${limit} character limit.`,
    };
  }

  return { prefix: "", announcement: "" };
}

function resolveCharacterCountState(
  current: number,
  max: number,
  warningThreshold: number,
  showOnlyNearLimit: boolean,
) {
  const count = Number.isFinite(current) ? Math.max(0, Math.floor(current)) : 0;
  const limit = Number.isFinite(max) ? Math.max(0, Math.floor(max)) : 0;

  const threshold = Number.isFinite(warningThreshold)
    ? Math.max(0, Math.min(100, warningThreshold))
    : 80;

  let percentage = 0;

  if (limit > 0) {
    percentage = (count / limit) * 100;
  } else if (count > 0) {
    percentage = 100;
  }

  const isError = count > limit;
  const isWarning = percentage >= threshold && !isError;
  const nearLimit = percentage >= threshold || count === limit;

  return {
    count,
    limit,
    isError,
    isWarning,
    valueHidden: showOnlyNearLimit && !nearLimit,
    ...getCharacterCountFeedback(count, limit, isError, isWarning),
  };
}

function FieldCharacterCount({
  current,
  max,
  warningThreshold = 80,
  showOnlyNearLimit = false,
  announce = true,
  className,
  ...props
}: FieldCharacterCountProps) {
  const {
    count,
    limit,
    isError,
    isWarning,
    valueHidden,
    prefix,
    announcement,
  } = resolveCharacterCountState(
    current,
    max,
    warningThreshold,
    showOnlyNearLimit,
  );

  return (
    <span
      data-slot="field-character-count"
      data-warning={isWarning || undefined}
      data-error={isError || undefined}
      className={cn(
        "shrink-0 text-xs text-muted-foreground tabular-nums",
        isWarning && "font-medium text-foreground",
        isError && "font-medium text-destructive",
        className,
      )}
      {...props}
    >
      <span
        data-slot="field-character-count-value"
        className={cn(valueHidden && "sr-only")}
        aria-label={`${count} of ${limit} characters`}
      >
        {prefix}
        {count}/{limit}
      </span>
      {announce && (
        <output
          data-slot="field-character-count-status"
          className="sr-only"
          aria-live="polite"
          aria-atomic="true"
        >
          {announcement}
        </output>
      )}
    </span>
  );
}

function FieldSeparator({
  children,
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="field-separator"
      data-content={!!children}
      className={cn(
        "relative my-2 flex min-h-5 items-center text-sm",
        className,
      )}
      {...props}
    >
      <Separator className="absolute inset-x-0 top-1/2" />
      {children && (
        <span
          data-slot="field-separator-content"
          className="relative mx-auto bg-background px-2 text-muted-foreground"
        >
          {children}
        </span>
      )}
    </div>
  );
}

interface FieldValidationIconProps extends React.ComponentProps<"span"> {
  state: "valid" | "invalid" | "validating";
  size?: "sm" | "default" | "lg";
}

// kira-kit-ignore spacing-scale: 14px icon optically matches sm/compact controls; documented half-step exception
const validationIconSizes = { sm: "size-3.5", default: "size-4", lg: "size-5" };

function FieldValidationIcon({
  state,
  size = "default",
  className,
  "aria-label": ariaLabel,
  ...props
}: FieldValidationIconProps) {
  const Icon = fieldValidationIcons[state];

  return (
    <span
      data-slot="field-validation-icon"
      data-state={state}
      aria-hidden={ariaLabel ? undefined : true}
      aria-label={ariaLabel}
      role={ariaLabel ? "img" : undefined}
      className={cn(
        "inline-flex shrink-0 items-center justify-center",
        validationIconSizes[size],
        state === "valid" && "text-foreground",
        state === "invalid" && "text-destructive",
        state === "validating" && "text-muted-foreground",
        className,
      )}
      {...props}
    >
      <Icon
        data-slot="field-validation-symbol"
        className="size-full"
        aria-hidden="true"
      />
    </span>
  );
}

interface FieldErrorProps extends Omit<
  FieldPrimitive.Error.Props,
  "className"
> {
  className?: string;
  errors?: Array<string | { message?: string } | undefined> | null;
  field?: FieldApiLike;
  showErrors?: boolean;
  showIcon?: boolean;
}

function resolveFieldErrorContent(
  children: React.ReactNode,
  suppliedErrors:
    Array<string | { message?: string } | undefined> | null | undefined,
) {
  const hasExternalContent = children != null || suppliedErrors != null;

  if (children != null) return { hasExternalContent, content: children };

  const messages = Array.from(
    new Set(
      (suppliedErrors ?? [])
        .map((error) => (isStringProp(error) ? error : error?.message))
        .filter((message): message is string => Boolean(message)),
    ),
  );

  const content =
    messages.length <= 1 ? (
      messages[0]
    ) : (
      <ul data-slot="field-error-list" className="ms-4 list-disc space-y-1">
        {messages.map((message) => (
          <li data-slot="field-error-item" key={message}>
            {message}
          </li>
        ))}
      </ul>
    );

  return { hasExternalContent, content };
}

function renderFieldErrorBody(
  showIcon: boolean,
  hasExternalContent: boolean,
  content: React.ReactNode,
) {
  if (hasExternalContent) {
    return (
      <>
        {showIcon && (
          <FieldValidationIcon state="invalid" size="sm" className="mt-1" />
        )}
        <div data-slot="field-error-content" className="min-w-0">
          {content}
        </div>
      </>
    );
  }

  if (!showIcon) return undefined;

  return (
    <>
      <FieldValidationIcon state="invalid" size="sm" className="mt-1" />
      <FieldPrimitive.Validity>
        {({ error: message }) => (
          <span data-slot="field-error-content">{message}</span>
        )}
      </FieldPrimitive.Validity>
    </>
  );
}

function FieldError({
  className,
  children,
  errors,
  field,
  showErrors = true,
  showIcon = false,
  match,
  ...props
}: FieldErrorProps) {
  if (!showErrors) return null;

  const suppliedErrors = field ? field.state.meta.errors : errors;

  const { hasExternalContent, content } = resolveFieldErrorContent(
    children,
    suppliedErrors,
  );

  if (hasExternalContent && !content) return null;

  return (
    <FieldPrimitive.Error
      data-slot="field-error"
      match={match ?? (hasExternalContent ? true : undefined)}
      aria-live="polite"
      className={cn(
        "flex items-start gap-2 text-sm leading-relaxed text-destructive wrap-anywhere",
        className,
      )}
      {...props}
    >
      {renderFieldErrorBody(showIcon, hasExternalContent, content)}
    </FieldPrimitive.Error>
  );
}

const FieldErrorText = FieldError;
const FieldValidity = FieldPrimitive.Validity;

type FieldStatusProps = FieldDescriptionProps & {
  state: FieldValidationIconProps["state"];
};

const fieldStatusLabels: Record<FieldStatusProps["state"], string> = {
  valid: "Looks good.",
  validating: "Checking this value…",
  invalid: "Check this value.",
};

function FieldStatus({
  state,
  className,
  children,
  ...props
}: FieldStatusProps) {
  return (
    <FieldDescription
      data-slot="field-status"

      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- This existing live region preserves its block layout and div ref contract; output introduces form-associated semantics.
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className={cn(
        "flex items-start gap-2",
        state === "valid" && "text-foreground",
        state === "invalid" && "text-destructive",
        className,
      )}
      {...props}
    >
      <FieldValidationIcon state={state} size="sm" className="mt-1" />
      <span data-slot="field-status-content">
        {children ?? fieldStatusLabels[state]}
      </span>
    </FieldDescription>
  );
}

type ZodValidatorOptions = {
  onChange?: boolean | number;
  onBlur?: boolean;
  onSubmit?: boolean;
};

type ZodValidatorReturn<T> = {
  onChange?: (args: { value: T }) => string | undefined;
  onBlur?: (args: { value: T }) => string | undefined;
  onSubmit?: (args: { value: T }) => string | undefined;
  onChangeAsyncDebounceMs?: number;
  onChangeAsync?: (args: {
    value: T;
    signal: AbortSignal;
  }) => Promise<string | undefined>;
};

function createZodValidator<T>(
  schema: ZodType<T>,
  options: ZodValidatorOptions = {},
): ZodValidatorReturn<T> {
  const validate = ({ value }: { value: T }) => {
    const parsed = schema.safeParse(value);

    return parsed.success ? undefined : parsed.error.issues[0]?.message;
  };

  const validators: ZodValidatorReturn<T> = {};

  if (options.onBlur !== false) validators.onBlur = validate;

  if (options.onSubmit !== false) validators.onSubmit = validate;

  if (options.onChange === true) validators.onChange = validate;

  if (isNumberProp(options.onChange)) {
    validators.onChangeAsyncDebounceMs = Number.isFinite(options.onChange)
      ? Math.max(0, options.onChange)
      : 0;
    validators.onChangeAsync = async ({ value, signal }) => {
      if (signal.aborted) return undefined;
      const parsed = await schema.safeParseAsync(value);

      if (signal.aborted) return undefined;

      return parsed.success ? undefined : parsed.error.issues[0]?.message;
    };
  }

  return validators;
}

interface FormFieldProps<TField extends React.ElementType = React.ElementType> {
  name: React.ComponentProps<TField> extends { name: infer TName }
    ? TName
    : never;
  form: { Field: TField };
  children: (field: FieldApiLike) => React.ReactNode;
  className?: string;
  orientation?: FieldProps["orientation"];
  disabled?: boolean;
  required?: boolean;
  readOnly?: boolean;
}

function FormField<TField extends React.ElementType>({
  name,
  form,
  children,
  ...props
}: FormFieldProps<TField>) {
  return React.createElement(form.Field, {
    name,
    // oxlint-disable-next-line react/no-children-prop -- TanStack Form requires a callable render prop, which is not a ReactNode child argument.
    children: (field: FieldApiLike) => (
      <Field
        {...props}
        name={field.name}
        invalid={!field.state.meta.isValid && field.state.meta.isTouched}
        touched={field.state.meta.isTouched}
        dirty={field.state.meta.isDirty}
        validating={field.state.meta.isValidating}
      >
        {children(field)}
      </Field>
    ),
  });
}

interface FieldInputProps extends Omit<InputProps, "showCount"> {
  className?: string;
  field?: FieldApiLike;
  label?: React.ReactNode;
  description?: React.ReactNode;
  error?: React.ReactNode;
  showCharacterCount?: boolean;
}

function useUncontrolledFieldValue(
  id: string,
  fallback: string,
  enabled: boolean,
) {
  const getControl = React.useCallback(() => {
    const control = document.getElementById(id);

    return control instanceof HTMLInputElement ||
      control instanceof HTMLTextAreaElement
      ? control
      : null;
  }, [id]);

  const subscribe = React.useCallback(
    (notify: () => void) => {
      if (!enabled) return () => {};

      let resetTimer: ReturnType<typeof setTimeout> | undefined;

      const onInput = (event: Event) => {
        if (event.target === getControl()) notify();
      };

      const onReset = (event: Event) => {
        if (getControl()?.form !== event.target) return;
        // Observe the final DOM value, even after successive canceled resets.
        clearTimeout(resetTimer);
        resetTimer = setTimeout(notify, 0);
      };

      const observer = new MutationObserver(notify);
      const control = getControl();

      if (control) {
        // defaultValue writes affect native input attributes or textarea text.
        observer.observe(control, {
          attributes: true,
          attributeFilter: ["value"],
          childList: true,
          characterData: true,
          subtree: true,
        });
      }

      document.addEventListener("input", onInput, true);
      document.addEventListener("change", onInput, true);
      document.addEventListener("reset", onReset, true);

      return () => {
        clearTimeout(resetTimer);
        observer.disconnect();
        document.removeEventListener("input", onInput, true);
        document.removeEventListener("change", onInput, true);
        document.removeEventListener("reset", onReset, true);
      };
    },
    [enabled, getControl],
  );

  const getSnapshot = React.useCallback(
    () => (enabled ? (getControl()?.value ?? fallback) : fallback),
    [enabled, fallback, getControl],
  );

  return React.useSyncExternalStore(subscribe, getSnapshot, () => fallback);
}

type FieldInputControlProps = Omit<
  FieldPrimitive.Control.Props,
  "className"
> & {
  className?: string;
  "data-slot": string;
};

type FieldInputRestProps = Omit<
  FieldInputProps,
  | "field"
  | "label"
  | "description"
  | "error"
  | "showCharacterCount"
  | "maxLength"
  | "className"
  | "id"
  | "disabled"
  | "required"
  | "readOnly"
  | "value"
  | "defaultValue"
  | "onValueChange"
  | "onBlur"
  | "render"
  | "size"
  | "prefix"
  | "suffix"
  | "showClear"
  | "onClear"
  | "showCopy"
  | "onCopySuccess"
  | "onCopyError"
  | "aria-describedby"
>;

function isStyledFieldControlRender(render: FieldInputProps["render"]) {
  return (
    React.isValidElement(render) &&
    (render.type === Input || render.type === Textarea)
  );
}

function useFieldInputValue(
  inputId: string,
  describedBy: string | undefined,
  counterId: string,
  {
    field,
    defaultValue,
    showCharacterCount,
    maxLength,
    value,
  }: Pick<
    FieldInputProps,
    "field" | "defaultValue" | "showCharacterCount" | "maxLength" | "value"
  >,
) {
  const counted = Boolean(showCharacterCount && maxLength !== undefined);

  const uncontrolledValue = useUncontrolledFieldValue(
    inputId,
    String(defaultValue ?? ""),
    counted && !field && value === undefined,
  );

  const fieldValue = field ? (field.state.value ?? "") : value;
  const currentValue = String(fieldValue ?? uncontrolledValue);

  const ariaDescribedBy =
    [describedBy, counted ? counterId : undefined].filter(Boolean).join(" ") ||
    undefined;

  return { counted, fieldValue, currentValue, ariaDescribedBy };
}

function buildFieldInputControlProps(
  props: FieldInputRestProps,
  inputId: string,
  fieldValue: FieldInputProps["value"],
  ariaDescribedBy: string | undefined,
  context: FieldContextValue | null,
  {
    field,
    defaultValue,
    disabled,
    required,
    readOnly,
    maxLength,
    className,
    onValueChange,
    onBlur,
  }: Pick<
    FieldInputProps,
    | "field"
    | "defaultValue"
    | "disabled"
    | "required"
    | "readOnly"
    | "maxLength"
    | "className"
    | "onValueChange"
    | "onBlur"
  >,
): FieldInputControlProps {
  return {
    ...props,
    id: inputId,
    "data-slot": "field-input",
    value: fieldValue,
    defaultValue: field ? undefined : defaultValue,
    disabled: disabled || context?.disabled,
    required: required ?? context?.required,
    readOnly: readOnly ?? context?.readOnly,
    maxLength,
    "aria-describedby": ariaDescribedBy,
    className,
    onValueChange: (
      next: string,
      details: FieldPrimitive.Control.ChangeEventDetails,
    ) => {
      onValueChange?.(next, details);

      if (details.isCanceled) return;
      field?.handleChange(next);
    },
    onBlur: (event) => {
      onBlur?.(event);

      if (!event.defaultPrevented) field?.handleBlur();
    },
  };
}

function FieldInputControl({
  controlProps,
  inputProps: {
    render,
    className,
    size,
    prefix,
    suffix,
    showClear,
    onClear,
    showCopy,
    onCopySuccess,
    onCopyError,
  },
}: {
  controlProps: FieldInputControlProps;
  inputProps: Pick<
    FieldInputProps,
    | "render"
    | "className"
    | "size"
    | "prefix"
    | "suffix"
    | "showClear"
    | "onClear"
    | "showCopy"
    | "onCopySuccess"
    | "onCopyError"
  >;
}) {
  if (render) {
    return (
      <FieldPrimitive.Control
        {...controlProps}
        render={render}
        className={cn(
          !isStyledFieldControlRender(render) && [
            fieldControlVariants(),
            "min-h-9",
          ],
          className,
        )}
      />
    );
  }

  return (
    <Input
      {...controlProps}
      size={size}
      prefix={prefix}
      suffix={suffix}
      showClear={showClear}
      onClear={onClear}
      showCopy={showCopy}
      onCopySuccess={onCopySuccess}
      onCopyError={onCopyError}
    />
  );
}

function FieldInputMetadata({
  description,
  counted,
  counterId,
  currentLength,
  maxLength,
}: {
  description: React.ReactNode;
  counted: boolean;
  counterId: string;
  currentLength: number;
  maxLength: number | undefined;
}) {
  if (description == null && !counted) return null;

  return (
    <div
      data-slot="field-metadata"
      className="flex min-w-0 items-start justify-between gap-3"
    >
      {description != null && (
        <FieldDescription>{description}</FieldDescription>
      )}
      {counted && maxLength !== undefined && (
        <FieldCharacterCount
          id={counterId}
          current={currentLength}
          max={maxLength}
          className="ms-auto"
        />
      )}
    </div>
  );
}

function FieldInput(allProps: FieldInputProps) {
  const {
    field: _field,
    label,
    description,
    error,
    showCharacterCount: _showCharacterCount,
    maxLength,
    className: _className,
    id,
    disabled: _disabled,
    required: _required,
    readOnly: _readOnly,
    value: _value,
    defaultValue: _defaultValue,
    onValueChange: _onValueChange,
    onBlur: _onBlur,
    render: _render,
    size: _size,
    prefix: _prefix,
    suffix: _suffix,
    showClear: _showClear,
    onClear: _onClear,
    showCopy: _showCopy,
    onCopySuccess: _onCopySuccess,
    onCopyError: _onCopyError,
    "aria-describedby": describedBy,
    ...props
  } = allProps;

  const context = useFieldContext();
  const generatedId = React.useId();
  const inputId = id ?? context?.id ?? generatedId;
  const counterId = `${inputId}-count`;

  const { counted, fieldValue, currentValue, ariaDescribedBy } =
    useFieldInputValue(inputId, describedBy, counterId, allProps);

  const controlProps = buildFieldInputControlProps(
    props,
    inputId,
    fieldValue,
    ariaDescribedBy,
    context,
    allProps,
  );

  return (
    <>
      {label != null && <FieldLabel htmlFor={inputId}>{label}</FieldLabel>}
      <FieldInputControl controlProps={controlProps} inputProps={allProps} />
      <FieldInputMetadata
        description={description}
        counted={counted}
        counterId={counterId}
        currentLength={currentValue.length}
        maxLength={maxLength}
      />
      {error != null && <FieldError showIcon>{error}</FieldError>}
    </>
  );
}

interface FieldRowProps extends React.ComponentProps<"div"> {
  gap?: "sm" | "default" | "lg";
}

const fieldRowGaps = { sm: "gap-2", default: "gap-4", lg: "gap-6" };

function FieldRow({ className, gap = "default", ...props }: FieldRowProps) {
  return (
    <div
      data-slot="field-row"
      className={cn(
        "flex min-w-0 w-full flex-col sm:flex-row sm:items-start",
        fieldRowGaps[gap],
        className,
      )}
      {...props}
    />
  );
}

interface KiraFieldControlProps {
  /** Apply to the registering primitive: an input/trigger, or NumberField/Combobox Root. */
  id: string;
  name?: string;
  disabled: boolean;
  required: boolean;
  readOnly: boolean;
}

interface KiraFieldBaseProps extends FieldProps {
  label: React.ReactNode;
  labelProps?: Omit<FieldLabelProps, "children">;
  description?: React.ReactNode;
  error?: React.ReactNode;
  successMessage?: React.ReactNode;
  field?: FieldApiLike;
  controlId?: string;
}

interface KiraFieldInputProps extends KiraFieldBaseProps {
  control?: undefined;
  value?: FieldInputProps["value"];
  defaultValue?: FieldInputProps["defaultValue"];
  onValueChange?: FieldInputProps["onValueChange"];
  inputProps?: Omit<
    FieldInputProps,
    | "field"
    | "label"
    | "description"
    | "error"
    | "value"
    | "defaultValue"
    | "onValueChange"
  >;
  maxLength?: number;
  showCharacterCount?: boolean;
  multiline?: boolean;
  rows?: number;
}

interface KiraFieldCustomProps extends KiraFieldBaseProps {
  /** Base UI controls register directly; wrap native controls in FieldControl. */
  control: (props: KiraFieldControlProps) => React.ReactNode;
  value?: never;
  defaultValue?: never;
  onValueChange?: never;
  inputProps?: never;
  maxLength?: never;
  showCharacterCount?: never;
  multiline?: never;
  rows?: never;
}

type KiraFieldProps = KiraFieldInputProps | KiraFieldCustomProps;

function resolveKiraFieldValidation({
  error,
  field,
  invalid,
  validating,
}: Pick<KiraFieldProps, "error" | "field" | "invalid" | "validating">) {
  const hasExternalError = React.Children.toArray(error).some(
    (content) => content !== "",
  );

  let resolvedInvalid = field
    ? !field.state.meta.isValid && field.state.meta.isTouched
    : undefined;

  if (hasExternalError) resolvedInvalid = true;

  return {
    hasExternalError,
    externalInvalid: invalid ?? resolvedInvalid,
    isValidating: validating ?? field?.state.meta.isValidating,
  };
}

function useKiraFieldMeta({
  id,
  controlId,
  inputProps,
  name,
  field,
}: Pick<KiraFieldProps, "id" | "controlId" | "inputProps" | "name" | "field">) {
  const generatedId = React.useId();
  const rootId = id ?? generatedId;

  return {
    rootId,
    inputId: controlId ?? inputProps?.id ?? `${rootId}-control`,
    fieldName: name ?? field?.name,
  };
}

function resolveKiraFieldRender(
  inputProps: KiraFieldInputProps["inputProps"],
  multiline: boolean,
  rows: number,
) {
  if (inputProps?.render !== undefined) return inputProps.render;

  if (!multiline) return undefined;

  return (
    <Textarea
      rows={rows}
      minRows={rows}
      size={inputProps?.size === "xs" ? "sm" : inputProps?.size}
      resize="vertical"
    />
  );
}

function resolveKiraFieldCount(
  maxLength: number | undefined,
  showCharacterCount: boolean | undefined,
  inputProps: KiraFieldInputProps["inputProps"],
) {
  const resolvedMaxLength = maxLength ?? inputProps?.maxLength;

  const resolvedShowCharacterCount =
    showCharacterCount ??
    inputProps?.showCharacterCount ??
    resolvedMaxLength !== undefined;

  return { resolvedMaxLength, resolvedShowCharacterCount };
}

function KiraFieldControl({
  inputId,
  fieldName,
  fieldProps,
}: {
  inputId: string;
  fieldName: string | undefined;
  fieldProps: KiraFieldProps;
}) {
  const {
    control,
    description,
    disabled,
    required,
    readOnly,
    inputProps,
    field,
    value,
    defaultValue,
    onValueChange,
    maxLength,
    showCharacterCount,
    multiline = false,
    rows = 3,
  } = fieldProps;

  if (control) {
    return (
      <>
        {control({
          id: inputId,
          name: fieldName,
          disabled: Boolean(disabled),
          required: Boolean(required),
          readOnly: Boolean(readOnly),
        })}
        {description != null && (
          <FieldDescription>{description}</FieldDescription>
        )}
      </>
    );
  }

  const { resolvedMaxLength, resolvedShowCharacterCount } =
    resolveKiraFieldCount(maxLength, showCharacterCount, inputProps);

  return (
    <FieldInput
      {...inputProps}
      id={inputId}
      field={field}
      value={value}
      defaultValue={defaultValue}
      onValueChange={onValueChange}
      description={description}
      maxLength={resolvedMaxLength}
      showCharacterCount={resolvedShowCharacterCount}
      render={resolveKiraFieldRender(inputProps, multiline, rows)}
      className={cn(multiline && "resize-y", inputProps?.className)}
    />
  );
}

function KiraFieldFeedback({
  isValidating,
  field,
  hasExternalError,
  error,
  successMessage,
  externalInvalid,
  disabled,
}: {
  isValidating: boolean | undefined;
  field: KiraFieldProps["field"];
  hasExternalError: boolean;
  error: KiraFieldProps["error"];
  successMessage: KiraFieldProps["successMessage"];
  externalInvalid: boolean | undefined;
  disabled: KiraFieldProps["disabled"];
}) {
  if (isValidating) return <FieldStatus state="validating" />;

  return (
    <>
      {field || hasExternalError ? (
        <FieldError field={hasExternalError ? undefined : field} showIcon>
          {hasExternalError ? error : undefined}
        </FieldError>
      ) : (
        <FieldError showIcon />
      )}
      {successMessage != null && !externalInvalid && !disabled && (
        <FieldValidity>
          {({ validity, value: checkedValue }) =>
            validity.valid === true &&
            checkedValue !== "" &&
            checkedValue != null ? (
              <FieldStatus state="valid">{successMessage}</FieldStatus>
            ) : null
          }
        </FieldValidity>
      )}
    </>
  );
}

function KiraField(allProps: KiraFieldProps) {
  const {
    label,
    labelProps,
    control,
    description: _description,
    error,
    successMessage,
    field,
    controlId: _controlId,
    value: _value,
    defaultValue: _defaultValue,
    onValueChange: _onValueChange,
    inputProps: _inputProps,
    maxLength: _maxLength,
    showCharacterCount: _showCharacterCount,
    multiline: _multiline,
    rows: _rows,
    validationMode = "onBlur",
    id: _id,
    name: _name,
    invalid: _invalid,
    dirty,
    touched,
    validating: _validating,
    disabled,
    required,
    readOnly,
    children,
    ...props
  } = allProps;

  const meta = useKiraFieldMeta(allProps);
  const validation = resolveKiraFieldValidation(allProps);

  return (
    <Field
      {...props}
      id={meta.rootId}
      name={meta.fieldName}
      validationMode={validationMode}
      invalid={validation.externalInvalid}
      dirty={dirty ?? field?.state.meta.isDirty}
      touched={touched ?? field?.state.meta.isTouched}
      validating={validation.isValidating}
      disabled={disabled}
      required={required}
      readOnly={readOnly}
      data-kira-field=""
    >
      <FieldLabel
        {...(control ? {} : { htmlFor: meta.inputId })}
        {...labelProps}
      >
        {label}
      </FieldLabel>
      <FieldContent>
        <KiraFieldControl
          inputId={meta.inputId}
          fieldName={meta.fieldName}
          fieldProps={allProps}
        />
        <KiraFieldFeedback
          isValidating={validation.isValidating}
          field={field}
          hasExternalError={validation.hasExternalError}
          error={error}
          successMessage={successMessage}
          externalInvalid={validation.externalInvalid}
          disabled={disabled}
        />
        {children}
      </FieldContent>
    </Field>
  );
}

interface FieldSummaryError {
  /** ID of the actual focusable input, not the surrounding Field. */
  id: string;
  message: React.ReactNode;
  label?: React.ReactNode;
}

interface FieldErrorSummaryProps extends Omit<
  React.ComponentProps<"div">,
  "children" | "title"
> {
  errors: readonly FieldSummaryError[];
  title?: React.ReactNode;
  focusOnError?: boolean;
  /** Change this after each failed submit to refocus an existing summary. */
  focusKey?: string | number;
}

function FieldErrorSummary({
  errors,
  title = "Check these fields",
  focusOnError = false,
  focusKey,
  className,
  ref,
  ...props
}: FieldErrorSummaryProps) {
  const summaryRef = React.useRef<HTMLDivElement>(null);
  const titleId = React.useId();
  const hasErrors = errors.length > 0;
  React.useEffect(() => {
    if (focusOnError && hasErrors) summaryRef.current?.focus();
  }, [focusOnError, hasErrors, focusKey]);

  const attachSummary = (element: HTMLDivElement | null) => {
    summaryRef.current = element;

    if (isFunctionProp(ref)) return ref(element);

    if (ref) ref.current = element;
  };

  if (!hasErrors) return null;

  return (
    <div
      {...props}
      ref={attachSummary}
      data-slot="field-error-summary"
      tabIndex={-1}
      aria-labelledby={titleId}
      className={cn(
        "rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        className,
      )}
    >
      <h3
        data-slot="field-error-summary-title"
        id={titleId}
        className="flex items-start gap-2 font-medium text-destructive"
      >
        <IconAlertCircle
          data-slot="field-error-summary-icon"
          className="mt-0.5 size-4 shrink-0"
          aria-hidden="true"
        />
        {title}
      </h3>
      <ul
        data-slot="field-error-summary-list"
        className="mt-3 flex flex-col gap-2"
      >
        {withOccurrenceKeys(errors, (error) => error.id).map(
          ({ item: { id: control, message, label }, key }) => (
            <li data-slot="field-error-summary-item" key={key}>
              <a
                data-slot="field-error-summary-link"
                href={`#${control}`}
                className="inline-block min-h-6 max-w-full text-destructive underline underline-offset-4 outline-none focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring wrap-anywhere"
                onClick={(event) => {
                  const target = document.getElementById(control);

                  if (target) {
                    event.preventDefault();
                    target.focus();
                  }
                }}
              >
                {label != null && <>{label}: </>}
                {message}
              </a>
            </li>
          ),
        )}
      </ul>
    </div>
  );
}

export {
  KiraField,
  FieldErrorSummary,
  Field,
  FieldSet,
  FieldLegend,
  FieldGroup,
  FieldContent,
  FieldItem,
  FieldLabel,
  FieldTitle,
  FieldDescription,
  FieldHelperText,
  FieldControl,
  FieldInput,
  FieldError,
  FieldErrorText,
  FieldValidity,
  FieldStatus,
  FieldCharacterCount,
  FieldValidationIcon,
  FieldSeparator,
  FieldRow,
  FormField,
  createZodValidator,
  useFieldContext,
  fieldVariants,
  fieldControlVariants,
  z,
};

export type {
  KiraFieldProps,
  KiraFieldInputProps,
  KiraFieldCustomProps,
  KiraFieldControlProps,
  FieldItemProps,
  FieldErrorSummaryProps,
  FieldSummaryError,
  FieldProps,
  FieldSetProps,
  FieldLegendProps,
  FieldGroupProps,
  FieldLabelProps,
  FieldTitleProps,
  FieldDescriptionProps,
  FieldControlProps,
  FieldInputProps,
  FieldErrorProps,
  FieldStatusProps,
  FieldCharacterCountProps,
  FieldValidationIconProps,
  FieldRowProps,
  FormFieldProps,
  FieldContextValue,
  ZodValidatorOptions,
  ZodValidatorReturn,
};

export type { AnyFieldApi as FieldApi };
