/* oxlint-disable react/only-export-components -- public compound API and variants */
"use client";

import * as React from "react";
import {
  isStringProp,
  omitComponentProps,
  resolveComponentDefaults,
  withOccurrenceKeys,
} from "@/lib/component-utils";
import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { IconPhotoOff, IconPlayerPlay, IconRefresh } from "@tabler/icons-react";
import { cva, type VariantProps } from "class-variance-authority";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { cn } from "cn";

const aspectRatioVariants = cva("relative w-full min-w-0 overflow-hidden", {
  variants: {
    fit: {
      cover: "[&_img]:object-cover [&_video]:object-cover",
      contain: "[&_img]:object-contain [&_video]:object-contain",
      fill: "[&_img]:object-fill [&_video]:object-fill",
      none: "[&_img]:object-none [&_video]:object-none",
      scaleDown: "[&_img]:object-scale-down [&_video]:object-scale-down",
    },
    position: {
      center: "[&_img]:object-center [&_video]:object-center",
      top: "[&_img]:object-top [&_video]:object-top",
      bottom: "[&_img]:object-bottom [&_video]:object-bottom",
      left: "[&_img]:object-left [&_video]:object-left",
      right: "[&_img]:object-right [&_video]:object-right",
      "top-left": "[&_img]:object-left-top [&_video]:object-left-top",
      "top-right": "[&_img]:object-right-top [&_video]:object-right-top",
      "bottom-left": "[&_img]:object-left-bottom [&_video]:object-left-bottom",
      "bottom-right":
        "[&_img]:object-right-bottom [&_video]:object-right-bottom",
    },
  },
  defaultVariants: { fit: "cover", position: "center" },
});

type AspectRatioPreset =
  "1:1" | "4:3" | "3:2" | "16:9" | "9:16" | "21:9" | "3:4" | "2:3";

const presetRatios: Record<AspectRatioPreset, number> = {
  "1:1": 1,
  "4:3": 4 / 3,
  "3:2": 3 / 2,
  "16:9": 16 / 9,
  "9:16": 9 / 16,
  "21:9": 21 / 9,
  "3:4": 3 / 4,
  "2:3": 2 / 3,
};

const positionAlignClasses: Record<
  NonNullable<VariantProps<typeof aspectRatioVariants>["position"]>,
  string
> = {
  center: "items-center justify-center",
  top: "items-start justify-center",
  bottom: "items-end justify-center",
  left: "items-center justify-start",
  right: "items-center justify-end",
  "top-left": "items-start justify-start",
  "top-right": "items-start justify-end",
  "bottom-left": "items-end justify-start",
  "bottom-right": "items-end justify-end",
};

function toRatioValue(ratio: number | AspectRatioPreset): number {
  const value = isStringProp(ratio) ? presetRatios[ratio] : ratio;

  return Number.isFinite(value) && value > 0 ? value : 1;
}

function coordinate(value: number) {
  return Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : 50;
}

interface AspectRatioProps
  extends
    Omit<useRender.ComponentProps<"div">, "className">,
    VariantProps<typeof aspectRatioVariants> {
  className?: string;
  ratio?: number | AspectRatioPreset;
  loading?: boolean;
  skeleton?: boolean;
  zoomOnHover?: boolean;
  focalPoint?: { x: number; y: number };
}

function AspectRatio({
  ratio = "1:1",
  fit = "cover",
  position = "center",
  loading = false,
  skeleton,
  zoomOnHover = false,
  focalPoint,
  className,
  children,
  style,
  ref,
  render,
  ...props
}: AspectRatioProps) {
  const reducedMotion = useReducedMotion();
  const dataLoading = loading || undefined;

  // SAFETY: Native element props are valid; data attributes and numeric CSS custom properties extend React's closed types.
  return useRender({
    defaultTagName: "div",
    render,
    ref,
    props: mergeProps<"div">(
      {
        "data-slot": "aspect-ratio",
        "data-loading": dataLoading,
        "aria-busy": dataLoading,
        className: cn(
          aspectRatioVariants({ fit, position: focalPoint ? null : position }),
          "aspect-[var(--aspect-ratio)]",
          {
            "[&_img]:object-[var(--aspect-ratio-focal)] [&_video]:object-[var(--aspect-ratio-focal)]":
              focalPoint,
          },
          {
            "motion-safe:[&_img]:transition-transform motion-safe:[&_img]:duration-200 motion-safe:hover:[&_img]:scale-105 motion-safe:[&_video]:transition-transform motion-safe:[&_video]:duration-200 motion-safe:hover:[&_video]:scale-105":
              zoomOnHover && !reducedMotion,
          },
          className,
        ),
        style: {
          "--aspect-ratio": toRatioValue(ratio),
          ...(focalPoint && {
            "--aspect-ratio-focal": `${coordinate(focalPoint.x)}% ${coordinate(focalPoint.y)}%`,
          }),
          ...style,
        } as React.CSSProperties,
        children: (
          <AspectRatioContent
            loading={loading}
            skeleton={skeleton}
            position={position}
          >
            {children}
          </AspectRatioContent>
        ),
      } as React.ComponentProps<"div">,
      props,
    ),
  });
}

function AspectRatioContent({
  loading,
  skeleton = loading,
  position,
  children,
}: Pick<AspectRatioProps, "loading" | "skeleton" | "position" | "children">) {
  return (
    <>
      <div
        data-slot="aspect-ratio-content"
        aria-hidden={loading || undefined}
        inert={loading || undefined}
        className={cn(
          "absolute inset-0 flex [&>img]:h-full [&>img]:w-full [&>video]:h-full [&>video]:w-full",
          positionAlignClasses[position ?? "center"],
        )}
      >
        {children}
      </div>
      {skeleton && (
        <Skeleton
          data-slot="aspect-ratio-skeleton"
          aria-hidden="true"
          className="absolute inset-0 h-full w-full rounded-none"
        />
      )}
    </>
  );
}

interface ResponsiveAspectRatioProps extends Omit<AspectRatioProps, "ratio"> {
  base: number | AspectRatioPreset;
  sm?: number | AspectRatioPreset;
  md?: number | AspectRatioPreset;
  lg?: number | AspectRatioPreset;
  xl?: number | AspectRatioPreset;
  query?: "viewport" | "container";
}

function ResponsiveAspectRatio({
  base,
  sm,
  md,
  lg,
  xl,
  query = "viewport",
  className,
  style,
  ...props
}: ResponsiveAspectRatioProps) {
  const baseRatio = toRatioValue(base);
  const smRatio = sm === undefined ? baseRatio : toRatioValue(sm);
  const mdRatio = md === undefined ? smRatio : toRatioValue(md);
  const lgRatio = lg === undefined ? mdRatio : toRatioValue(lg);
  const xlRatio = xl === undefined ? lgRatio : toRatioValue(xl);

  // SAFETY: Native element props are valid; data attributes and numeric CSS custom properties extend React's closed types.
  const frame = (
    <AspectRatio
      {...props}
      data-slot="responsive-aspect-ratio"
      data-query={query}
      ratio={base}
      className={cn(
        query === "container"
          ? "@sm/aspect-ratio:aspect-(--aspect-ratio-sm) @md/aspect-ratio:aspect-(--aspect-ratio-md) @lg/aspect-ratio:aspect-(--aspect-ratio-lg) @xl/aspect-ratio:aspect-(--aspect-ratio-xl)"
          : "sm:aspect-(--aspect-ratio-sm) md:aspect-(--aspect-ratio-md) lg:aspect-(--aspect-ratio-lg) xl:aspect-(--aspect-ratio-xl)",
        className,
      )}
      style={
        {
          "--aspect-ratio-sm": smRatio,
          "--aspect-ratio-md": mdRatio,
          "--aspect-ratio-lg": lgRatio,
          "--aspect-ratio-xl": xlRatio,
          ...style,
        } as React.CSSProperties
      }
    />
  );

  return query === "container" ? (
    <div
      data-slot="aspect-ratio-container"
      className="@container/aspect-ratio w-full min-w-0"
    >
      {frame}
    </div>
  ) : (
    frame
  );
}

type AspectRatioMediaStatus = "loading" | "loaded" | "error";

interface AspectRatioSource {
  srcSet: string;
  media?: string;
  type?: string;
  sizes?: string;
}

interface AspectRatioImageProps extends React.ComponentProps<"img"> {
  placeholderSrc?: string;
  fallback?: React.ReactNode;
  onStatusChange?: (status: AspectRatioMediaStatus) => void;
  sources?: AspectRatioSource[];
}

function useAspectRatioImage({
  src,
  srcSet,
  hasSources = false,
  alt = "",
  onStatusChange,
  onLoad,
  onError,
  className,
  style,
  ref,
  loading = "lazy",
  decoding = "async",
  ...props
}: Omit<AspectRatioImageProps, "placeholderSrc" | "fallback" | "sources"> & {
  hasSources?: boolean;
}) {
  const [status, setStatus] = React.useState<AspectRatioMediaStatus>(
    src || srcSet || hasSources ? "loading" : "error",
  );

  const reducedMotion = useReducedMotion();

  const notifyStatus = React.useEffectEvent((value: AspectRatioMediaStatus) =>
    onStatusChange?.(value),
  );

  React.useEffect(() => {
    notifyStatus(status);
  }, [status]);

  const imageRef = React.useCallback((image: HTMLImageElement | null) => {
    if (image?.complete && (image.currentSrc || image.src))
      setStatus(image.naturalWidth > 0 ? "loaded" : "error");
  }, []);

  // SAFETY: Native element props are valid; data attributes and numeric CSS custom properties extend React's closed types.
  const image = useRender({
    defaultTagName: "img",
    ref: [ref ?? null, imageRef],
    props: mergeProps<"img">(
      {
        "data-slot": "aspect-ratio-image",
        src,
        srcSet,
        alt,
        loading,
        decoding,
        className: cn(
          "absolute inset-0 h-full w-full",
          { "opacity-0": status !== "loaded" },
          { invisible: status === "error" },
          {
            "transition-opacity duration-200 motion-reduce:transition-none":
              !reducedMotion,
          },
          className,
        ),
        style,
        onLoad: (event) => {
          setStatus("loaded");
          onLoad?.(event);
        },
        onError: (event) => {
          setStatus("error");
          onError?.(event);
        },
      } as React.ComponentProps<"img">,
      props,
    ),
  });

  return { status, image };
}

function AspectRatioImagePicture({
  sources,
  image,
}: {
  sources: AspectRatioSource[] | undefined;
  image: React.ReactNode;
}) {
  if (!sources?.length) return image;

  return (
    <picture data-slot="aspect-ratio-picture" className="block h-full w-full">
      {withOccurrenceKeys(
        sources,
        (source) =>
          `${source.media}:${source.type}:${source.srcSet}:${source.sizes}`,
      ).map(({ item: source, key }) => (
        <source data-slot="aspect-ratio-source" key={key} {...source} />
      ))}
      {image}
    </picture>
  );
}

function AspectRatioImageResource({
  placeholderSrc,
  fallback,
  sources,
  alt = "",
  ...props
}: AspectRatioImageProps) {
  const { status, image } = useAspectRatioImage({
    alt,
    hasSources: Boolean(sources?.length),
    ...props,
  });

  return (
    <span
      data-slot="aspect-ratio-image-wrapper"
      data-state={status}
      aria-busy={status === "loading" || undefined}
      className="relative block h-full w-full overflow-hidden"
    >
      {status === "loading" &&
        (placeholderSrc ? (
          <img
            data-slot="aspect-ratio-placeholder"
            src={placeholderSrc}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 h-full w-full scale-105 blur-md"
          />
        ) : (
          <Skeleton
            data-slot="aspect-ratio-image-skeleton"
            aria-hidden="true"
            className="absolute inset-0 h-full w-full rounded-none"
          />
        ))}
      <AspectRatioImagePicture sources={sources} image={image} />
      {status === "error" && (
        <span
          data-slot="aspect-ratio-image-error"
          className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-muted p-4 text-center text-sm text-muted-foreground"
        >
          {fallback === undefined ? (
            <>
              <IconPhotoOff aria-hidden="true" className="size-6" />
              <span>{alt ? `Unable to load ${alt}` : "Image unavailable"}</span>
            </>
          ) : (
            fallback
          )}
        </span>
      )}
    </span>
  );
}

function AspectRatioImage(props: AspectRatioImageProps) {
  const sourceKeys =
    props.sources
      ?.map((source) => `${source.media}:${source.srcSet}`)
      .join("|") ?? "";

  const resourceKey = [props.src ?? "", props.srcSet ?? "", sourceKeys].join(
    "|",
  );

  return <AspectRatioImageResource key={resourceKey} {...props} />;
}

type AspectRatioVideoProps = React.ComponentProps<"video"> & {
  /** Real caption resources supplied by the caller. */
  captions?: Omit<React.ComponentProps<"track">, "kind">[];
};

function AspectRatioVideo({
  className,
  captions,
  children,
  ...props
}: AspectRatioVideoProps) {
  return (
    // oxlint-disable-next-line jsx-a11y/media-has-caption -- This video wrapper accepts real caller-provided caption resources and child tracks; it cannot synthesize a caption URL.
    <video
      data-slot="aspect-ratio-video"
      className={cn("h-full w-full", className)}
      {...props}
    >
      {captions
        ? withOccurrenceKeys(
            captions,
            (caption) => `${caption.src}:${caption.srcLang}:${caption.label}`,
          ).map(({ item: caption, key }) => (
            <track key={key} kind="captions" {...caption} />
          ))
        : null}
      {children}
    </video>
  );
}

type AspectRatioEmbedProps = React.ComponentProps<"iframe">;

function AspectRatioEmbed({
  className,
  title = "Embedded content",
  loading = "lazy",
  ...props
}: AspectRatioEmbedProps) {
  return (
    <iframe
      data-slot="aspect-ratio-embed"
      title={title || "Embedded content"}
      loading={loading}
      className={cn("h-full w-full border-0", className)}
      {...props}
    />
  );
}

interface KiraAspectRatioProps extends Omit<AspectRatioProps, "children"> {
  src?: string;
  type?: "image" | "video" | "embed";
  alt?: string;
  placeholderSrc?: string;
  imageProps?: React.ComponentProps<"img">;
  videoProps?: AspectRatioVideoProps;
  embedProps?: React.ComponentProps<"iframe">;
  children?: React.ReactNode;
  sources?: AspectRatioSource[];
  responsive?: Omit<ResponsiveAspectRatioProps, keyof AspectRatioProps>;
  deferEmbed?: boolean;
  posterSrc?: string;
  activateLabel?: string;
  errorMessage?: string;
  emptyMessage?: string;
  onRetry?: () => void | Promise<void>;
  onMediaStatusChange?: (status: AspectRatioMediaStatus) => void;
}

const kiraAspectRatioDefaults = {
  type: "image",
  alt: "",
  deferEmbed: true,
  activateLabel: "Load embedded content",
  errorMessage: "Media could not be loaded.",
  emptyMessage: "No media selected",
  loading: false,
} as const;

const kiraAspectRatioOmittedProps = [
  "src",
  "type",
  "alt",
  "placeholderSrc",
  "imageProps",
  "videoProps",
  "embedProps",
  "children",
  "sources",
  "responsive",
  "deferEmbed",
  "posterSrc",
  "activateLabel",
  "errorMessage",
  "emptyMessage",
  "onRetry",
  "onMediaStatusChange",
  "loading",
  "skeleton",
] as const;

async function retryAspectRatioResource(
  onRetry: KiraAspectRatioProps["onRetry"],
  retryRequest: React.RefObject<number>,
  retryPending: React.RefObject<boolean>,
  setRetrying: React.Dispatch<React.SetStateAction<boolean>>,
  setRetryError: React.Dispatch<React.SetStateAction<string>>,
  setStatus: React.Dispatch<React.SetStateAction<AspectRatioMediaStatus>>,
  setRevision: React.Dispatch<React.SetStateAction<number>>,
) {
  if (retryPending.current) return;
  const attempt = ++retryRequest.current;
  retryPending.current = true;
  setRetrying(true);
  setRetryError("");

  try {
    await onRetry?.();

    if (attempt !== retryRequest.current) return;
    setStatus("loading");
    setRevision((value) => value + 1);
  } catch (error) {
    if (attempt === retryRequest.current)
      setRetryError(
        error instanceof Error ? error.message : "Retry failed. Try again.",
      );
  } finally {
    if (attempt === retryRequest.current) {
      retryPending.current = false;
      setRetrying(false);
    }
  }
}

function useAspectRatioResource(
  identity: string,
  onRetry: KiraAspectRatioProps["onRetry"],
  onMediaStatusChange: KiraAspectRatioProps["onMediaStatusChange"],
) {
  const [previousSource, setPreviousSource] = React.useState(identity);
  const [status, setStatus] = React.useState<AspectRatioMediaStatus>("loading");
  const [revision, setRevision] = React.useState(0);
  const [activated, setActivated] = React.useState(false);
  const [retrying, setRetrying] = React.useState(false);
  const [retryError, setRetryError] = React.useState("");

  const [loadedEmbed, setLoadedEmbed] =
    React.useState<HTMLIFrameElement | null>(null);

  const focusEmbedAfterActivation = React.useRef(false);
  const retryRequest = React.useRef(0);
  const retryPending = React.useRef(false);

  if (identity !== previousSource) {
    setPreviousSource(identity);
    setStatus("loading");
    setRevision(0);
    setActivated(false);
    setRetrying(false);
    setRetryError("");
    setLoadedEmbed(null);
  }

  React.useEffect(() => {
    retryRequest.current += 1;
    retryPending.current = false;

    return () => {
      retryRequest.current += 1;
      retryPending.current = false;
      focusEmbedAfterActivation.current = false;
    };
  }, [identity]);

  const updateStatus = (next: AspectRatioMediaStatus) => {
    setStatus(next);
    onMediaStatusChange?.(next);
  };

  const retry = () =>
    retryAspectRatioResource(
      onRetry,
      retryRequest,
      retryPending,
      setRetrying,
      setRetryError,
      setStatus,
      setRevision,
    );

  const activate = () => {
    focusEmbedAfterActivation.current = true;
    setActivated(true);
    setStatus("loading");
  };

  const transferEmbedFocus = React.useCallback(() => {
    if (!loadedEmbed || !focusEmbedAfterActivation.current) return;
    focusEmbedAfterActivation.current = false;
    const ownerDoc = loadedEmbed.ownerDocument;

    // Loading makes the media inert. Transfer focus after that state clears,
    // unless the reader has already moved to another control while waiting.
    if (loadedEmbed.isConnected && ownerDoc.activeElement === ownerDoc.body)
      loadedEmbed.focus();
  }, [loadedEmbed]);

  return {
    status,
    revision,
    activated,
    retrying,
    retryError,
    setLoadedEmbed,
    transferEmbedFocus,
    updateStatus,
    retry,
    activate,
  };
}

function getAspectRatioSrc(
  input: KiraAspectRatioProps,
  type: "image" | "video" | "embed",
) {
  if (input.src) return input.src;

  if (type === "video") return input.videoProps?.src;

  if (type === "embed") return input.embedProps?.src;

  return input.imageProps?.src;
}

function hasAspectRatioSource(
  input: KiraAspectRatioProps,
  type: "image" | "video" | "embed",
) {
  if (getAspectRatioSrc(input, type)) return true;

  if (type === "embed") return Boolean(input.embedProps?.srcDoc);

  if (type === "video") return Boolean(input.videoProps?.children);

  return Boolean(input.imageProps?.srcSet || input.sources?.length);
}

function getAspectRatioAvailability(
  input: KiraAspectRatioProps,
  type: "image" | "video" | "embed",
  deferEmbed: boolean,
  activated: boolean,
) {
  const custom = input.children !== undefined;
  const available = hasAspectRatioSource(input, type);

  const deferred =
    type === "embed" && deferEmbed && !activated && available && !custom;

  return { custom, available, deferred };
}

function getAspectRatioFrameState({
  custom,
  available,
  deferred,
  loading,
  type,
  preload,
  status,
  retrying,
}: {
  custom: boolean;
  available: boolean;
  deferred: boolean;
  loading: boolean;
  type: "image" | "video" | "embed";
  preload: string | undefined;
  status: AspectRatioMediaStatus;
  retrying: boolean;
}) {
  const activeMedia = !custom && available && !deferred;
  const awaitsPlay = type === "video" && preload === "none";

  const busy = [
    loading,
    retrying,
    activeMedia && !awaitsPlay && status === "loading",
  ].some(Boolean);

  let dataState: string = "empty";

  if (custom) dataState = "custom";
  else if (deferred) dataState = "deferred";
  else if (available) dataState = status;

  return { busy, dataState };
}

function aspectRatioResourceIdentity(
  input: KiraAspectRatioProps,
  type: "image" | "video" | "embed",
) {
  const sourceSets =
    input.sources?.map((source) => source.srcSet).join("|") ?? "";

  const src = getAspectRatioSrc(input, type) ?? "";

  return `${type}|${src}|${input.imageProps?.srcSet ?? ""}|${input.embedProps?.srcDoc ?? ""}|${sourceSets}`;
}

function KiraAspectRatio(input: KiraAspectRatioProps) {
  const options = resolveComponentDefaults(input, kiraAspectRatioDefaults);
  const identity = aspectRatioResourceIdentity(input, options.type);

  const resource = useAspectRatioResource(
    identity,
    input.onRetry,
    input.onMediaStatusChange,
  );

  const { custom, available, deferred } = getAspectRatioAvailability(
    input,
    options.type,
    options.deferEmbed,
    resource.activated,
  );

  const { busy, dataState } = getAspectRatioFrameState({
    custom,
    available,
    deferred,
    loading: options.loading,
    type: options.type,
    preload: input.videoProps?.preload,
    status: resource.status,
    retrying: resource.retrying,
  });

  const { transferEmbedFocus } = resource;

  React.useEffect(() => {
    if (!busy) transferEmbedFocus();
  }, [busy, transferEmbedFocus]);

  const frameProps = {
    ...omitComponentProps(input, kiraAspectRatioOmittedProps),
    loading: busy,
    skeleton:
      input.skeleton ?? (options.loading || (options.type !== "image" && busy)),
    "data-state": dataState,
  };

  const content = (
    <>
      <KiraAspectRatioMedia
        input={input}
        type={options.type}
        alt={options.alt}
        activateLabel={options.activateLabel}
        available={available}
        deferred={deferred}
        resourceKey={`${identity}:${resource.revision}`}
        resource={resource}
      />
      {!custom && (!available || resource.status === "error") && !deferred && (
        <AspectRatioStateMessageView
          available={available}
          errorMessage={options.errorMessage}
          emptyMessage={options.emptyMessage}
          retryError={resource.retryError}
          onRetry={input.onRetry}
          retrying={resource.retrying}
          retry={resource.retry}
        />
      )}
    </>
  );

  return input.responsive ? (
    <ResponsiveAspectRatio {...frameProps} {...input.responsive}>
      {content}
    </ResponsiveAspectRatio>
  ) : (
    <AspectRatio {...frameProps}>{content}</AspectRatio>
  );
}

type AspectRatioResourceState = ReturnType<typeof useAspectRatioResource>;

function KiraAspectRatioMedia({
  input,
  type,
  alt,
  activateLabel,
  available,
  deferred,
  resourceKey,
  resource,
}: {
  input: KiraAspectRatioProps;
  type: "image" | "video" | "embed";
  alt: string;
  activateLabel: string;
  available: boolean;
  deferred: boolean;
  resourceKey: string;
  resource: AspectRatioResourceState;
}) {
  if (input.children !== undefined) return input.children;

  if (!available) return null;

  if (deferred) {
    return (
      <AspectRatioEmbedPreview
        posterSrc={input.posterSrc}
        activateLabel={activateLabel}
        onActivate={resource.activate}
      />
    );
  }

  if (type === "video") {
    return (
      <KiraAspectRatioVideoMedia
        src={input.src}
        videoProps={input.videoProps}
        resourceKey={resourceKey}
        updateStatus={resource.updateStatus}
      />
    );
  }

  if (type === "embed") {
    return (
      <KiraAspectRatioEmbedMedia
        src={input.src}
        alt={alt}
        embedProps={input.embedProps}
        resourceKey={resourceKey}
        updateStatus={resource.updateStatus}
        setLoadedEmbed={resource.setLoadedEmbed}
      />
    );
  }

  return (
    <AspectRatioImage
      key={resourceKey}
      {...input.imageProps}
      src={input.src ?? input.imageProps?.src}
      alt={alt}
      placeholderSrc={input.placeholderSrc}
      sources={input.sources}
      fallback={null}
      onStatusChange={resource.updateStatus}
    />
  );
}

function KiraAspectRatioVideoMedia({
  src,
  videoProps,
  resourceKey,
  updateStatus,
}: {
  src?: string;
  videoProps?: AspectRatioVideoProps;
  resourceKey: string;
  updateStatus: (status: AspectRatioMediaStatus) => void;
}) {
  return (
    <AspectRatioVideo
      key={resourceKey}
      {...videoProps}
      src={src ?? videoProps?.src}
      controls={videoProps?.controls ?? true}
      preload={videoProps?.preload ?? "metadata"}
      onLoadedMetadata={(event) => {
        updateStatus("loaded");
        videoProps?.onLoadedMetadata?.(event);
      }}
      onError={(event) => {
        updateStatus("error");
        videoProps?.onError?.(event);
      }}
    />
  );
}

function KiraAspectRatioEmbedMedia({
  src,
  alt,
  embedProps,
  resourceKey,
  updateStatus,
  setLoadedEmbed,
}: {
  src?: string;
  alt: string;
  embedProps?: React.ComponentProps<"iframe">;
  resourceKey: string;
  updateStatus: (status: AspectRatioMediaStatus) => void;
  setLoadedEmbed: (element: HTMLIFrameElement | null) => void;
}) {
  return (
    <AspectRatioEmbed
      key={resourceKey}
      {...embedProps}
      src={src ?? embedProps?.src}
      title={embedProps?.title || alt || "Embedded content"}
      onLoad={(event) => {
        updateStatus("loaded");
        setLoadedEmbed(event.currentTarget);
        embedProps?.onLoad?.(event);
      }}
      onError={(event) => {
        updateStatus("error");
        embedProps?.onError?.(event);
      }}
    />
  );
}

function AspectRatioEmbedPreview({
  posterSrc,
  activateLabel,
  onActivate,
}: {
  posterSrc?: string;
  activateLabel: string;
  onActivate: () => void;
}) {
  return (
    <div
      data-slot="aspect-ratio-embed-preview"
      className="relative flex h-full w-full items-center justify-center bg-muted"
    >
      {posterSrc && <AspectRatioImage src={posterSrc} alt="" />}
      <div
        data-slot="aspect-ratio-embed-control"
        className="absolute inset-0 flex items-center justify-center p-4"
      >
        <Button
          data-slot="aspect-ratio-embed-activate"
          variant="secondary"
          className="min-h-11 max-w-full whitespace-normal"
          onClick={onActivate}
        >
          <IconPlayerPlay className="size-4" aria-hidden="true" />
          {activateLabel}
        </Button>
      </div>
    </div>
  );
}

function AspectRatioStateMessageView({
  available,
  errorMessage,
  emptyMessage,
  retryError,
  onRetry,
  retrying,
  retry,
}: {
  available: boolean;
  errorMessage: string;
  emptyMessage: string;
  retryError: string;
  onRetry: (() => void | Promise<void>) | undefined;
  retrying: boolean;
  retry: () => Promise<void>;
}) {
  return (
    <div
      data-slot={available ? "aspect-ratio-recovery" : "aspect-ratio-empty"}
      className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-muted p-4 text-center text-sm text-muted-foreground"
    >
      <IconPhotoOff aria-hidden="true" className="size-6" />
      <span data-slot="aspect-ratio-state-message">
        {available ? errorMessage : emptyMessage}
      </span>
      {retryError && (
        <span
          data-slot="aspect-ratio-retry-error"
          // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- This live status container preserves the surrounding custom layout.
          role="status"
          className="text-destructive"
        >
          {retryError}
        </span>
      )}
      {(available || onRetry) && (
        <Button
          data-slot="aspect-ratio-retry"
          variant="outline"
          size="sm"
          disabled={retrying}
          aria-busy={retrying || undefined}
          className="min-h-11"
          onClick={() => {
            void retry();
          }}
        >
          <IconRefresh className="size-4" aria-hidden="true" />
          {retrying ? "Retrying…" : "Try again"}
        </Button>
      )}
    </div>
  );
}

export {
  AspectRatio,
  ResponsiveAspectRatio,
  AspectRatioImage,
  AspectRatioVideo,
  AspectRatioEmbed,
  KiraAspectRatio,
  aspectRatioVariants,
  presetRatios,
};

export type {
  AspectRatioProps,
  ResponsiveAspectRatioProps,
  AspectRatioImageProps,
  AspectRatioVideoProps,
  AspectRatioEmbedProps,
  KiraAspectRatioProps,
  AspectRatioPreset,
  AspectRatioMediaStatus,
  AspectRatioSource,
};
