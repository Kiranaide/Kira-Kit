"use client";

import * as React from "react";
import {
  isFunctionProp,
  omitComponentProps,
  resolveComponentDefaults,
  withOccurrenceKeys,
} from "@/lib/component-utils";
import { useId } from "react";
import {
  IconCheck,
  IconChevronLeft,
  IconChevronRight,
  IconEye,
  IconEyeOff,
  IconMinimize,
  IconPlayerPause,
  IconPlayerPlay,
  IconRotateClockwise,
  IconX,
  IconZoomIn,
  IconZoomOut,
  IconZoomReset,
  IconDownload,
  IconShare,
  IconMaximize,
  IconKeyboard,
  IconPhoto,
  IconAlertCircle,
} from "@tabler/icons-react";
import useEmblaCarousel, {
  type EmblaViewportRefType,
} from "embla-carousel-react";
import type { EmblaCarouselType } from "embla-carousel";
import Autoplay from "embla-carousel-autoplay";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { useReducedMotion } from "@/hooks/use-reduced-motion";

const carouselVariants = cva("relative group", {
  variants: {
    variant: {
      default: "",
      cards: "",
      fade: "",
      peek: "",
      zoom: "",
      flip: "",
    },
    orientation: {
      horizontal: "",
      vertical: "",
    },
  },
  defaultVariants: {
    variant: "default",
    orientation: "horizontal",
  },
});

const carouselContentVariants = cva("flex", {
  variants: {
    orientation: {
      horizontal: "-ml-4",
      vertical: "-mt-4 flex-col",
    },
    variant: {
      default: "",
      cards: "",
      fade: "relative",
      peek: "",
      zoom: "items-center justify-center",
      flip: "perspective-1000",
    },
  },
  defaultVariants: {
    orientation: "horizontal",
    variant: "default",
  },
});

const carouselItemVariants = cva("min-w-0 shrink-0 grow-0", {
  variants: {
    variant: {
      default: "basis-full pl-4",
      cards: "pl-4 md:basis-1/2 lg:basis-1/3",
      fade: "basis-full absolute inset-0 motion-safe:transition-opacity motion-safe:duration-500",
      peek: "basis-[85%] pl-4",
      zoom: "basis-full pl-4 motion-safe:transition-transform motion-safe:duration-300",
      flip: "basis-full pl-4",
    },
  },
  defaultVariants: {
    variant: "default",
  },
});

const carouselButtonVariants = cva(
  "inline-flex h-10 w-10 items-center justify-center rounded-full border bg-background/80 p-0 text-foreground shadow-md backdrop-blur-sm transition-[background-color,box-shadow,color] hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default: "",
        subtle: "bg-background/50 hover:bg-background/80",
        ghost: "border-0 bg-transparent shadow-none hover:bg-accent",
      },
      position: {
        absolute: "absolute",
        relative: "relative",
      },
    },
    defaultVariants: {
      variant: "default",
      position: "absolute",
    },
  },
);

const carouselDotVariants = cva(
  // kira-kit-ignore layout-transitions: dot pill stretch (w-2 to w-4) is the intended indicator animation
  "relative inline-flex items-center justify-center rounded-full transition-[width,background-color] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
  {
    variants: {
      state: {
        // kira-kit-ignore target-size: 8px visual dot inside the 44px CarouselDot button target
        inactive: "h-2 w-2 bg-muted-foreground/50 hover:bg-muted-foreground/70",
        active: "h-2 w-4 bg-primary",
      },
    },
    defaultVariants: {
      state: "inactive",
    },
  },
);

interface CarouselProps
  extends
    Omit<React.ComponentPropsWithoutRef<"div">, "onResize" | "onScroll">,
    VariantProps<typeof carouselVariants> {
  loop?: boolean;
  align?: "start" | "center" | "end";
  autoplay?: boolean;
  autoplayInterval?: number;
  pauseOnHover?: boolean;
  pauseOnFocus?: boolean;
  onSlideChange?: (index: number) => void;
  onAutoplayChange?: (isPlaying: boolean) => void;
  onInit?: (api: EmblaCarouselType) => void;
  onResize?: () => void;
  onSettle?: () => void;
  onCarouselScroll?: (progress: number) => void;
  setApi?: (api: EmblaCarouselType) => void;
}

type CarouselContentProps = React.ComponentPropsWithoutRef<"div">;

interface CarouselItemProps
  extends
    React.ComponentPropsWithoutRef<"div">,
    VariantProps<typeof carouselItemVariants> {
  index?: number;
}

type CarouselPreviousProps = React.ComponentPropsWithoutRef<"button"> &
  VariantProps<typeof carouselButtonVariants>;

type CarouselNextProps = React.ComponentPropsWithoutRef<"button"> &
  VariantProps<typeof carouselButtonVariants>;

interface CarouselDotsProps extends React.ComponentPropsWithoutRef<"div"> {
  count?: number;
}

interface CarouselDotProps
  extends
    React.ComponentPropsWithoutRef<"button">,
    Omit<VariantProps<typeof carouselDotVariants>, "state"> {
  index: number;
  isActive?: boolean;
}

interface CarouselAutoplayButtonProps
  extends
    React.ComponentPropsWithoutRef<"button">,
    VariantProps<typeof carouselButtonVariants> {
  isPlaying?: boolean;
  onToggle?: () => void;
}

interface CarouselProgressBarProps extends React.ComponentPropsWithoutRef<"div"> {
  animated?: boolean;
}

interface CarouselThumbnailsProps extends React.ComponentPropsWithoutRef<"div"> {
  images: { src: string; alt: string }[];
}

interface CarouselLightboxProps extends React.ComponentPropsWithoutRef<"div"> {
  images: { src: string; alt: string; title?: string }[];
  initialIndex?: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface CarouselImageProps extends Omit<
  React.ImgHTMLAttributes<HTMLImageElement>,
  "loading"
> {
  loading?: "lazy" | "eager";
  showSkeleton?: boolean;
  skeletonClassName?: string;
  errorClassName?: string;
  errorContent?: React.ReactNode;
}

type CarouselCounterProps = React.ComponentPropsWithoutRef<"div">;

type CarouselContextValue = {
  emblaApi: EmblaCarouselType | undefined;
  emblaRef: EmblaViewportRefType;
  carouselId: string;
  scrollPrev: () => void;
  scrollNext: () => void;
  scrollTo: (index: number) => void;
  canScrollPrev: boolean;
  canScrollNext: boolean;
  selectedIndex: number;
  slideCount: number;
  orientation: "horizontal" | "vertical";
  variant:
    "default" | "cards" | "fade" | "peek" | "zoom" | "flip" | null | undefined;
  prefersReducedMotion: boolean;
  isAutoPlaying: boolean;
  isDragging: boolean;
  toggleAutoplay: () => void;
  setApi?: (api: EmblaCarouselType) => void;
};

const CarouselContext = React.createContext<CarouselContextValue | undefined>(
  undefined,
);

const useCarousel = () => {
  const context = React.useContext(CarouselContext);

  if (!context) {
    throw new Error("useCarousel must be used within a Carousel component");
  }

  return context;
};

function useCarouselApi() {
  const [api, setApi] = React.useState<EmblaCarouselType | undefined>();

  const [current, setCurrent] = React.useState(0);
  const [count, setCount] = React.useState(0);
  const [canScrollPrev, setCanScrollPrev] = React.useState(false);
  const [canScrollNext, setCanScrollNext] = React.useState(false);

  React.useEffect(() => {
    if (!api) return;

    const onSelect = () => {
      setCurrent(api.selectedScrollSnap());
      setCount(api.scrollSnapList().length);
      setCanScrollPrev(api.canScrollPrev());
      setCanScrollNext(api.canScrollNext());
    };

    onSelect();

    api.on("select", onSelect);
    api.on("reInit", onSelect);

    return () => {
      api.off("select", onSelect);
      api.off("reInit", onSelect);
    };
  }, [api]);

  const scrollPrev = React.useCallback(() => api?.scrollPrev(), [api]);
  const scrollNext = React.useCallback(() => api?.scrollNext(), [api]);

  const scrollTo = React.useCallback(
    (index: number) => api?.scrollTo(index),
    [api],
  );

  return {
    api,
    setApi,
    current,
    count,
    canScrollPrev,
    canScrollNext,
    scrollPrev,
    scrollNext,
    scrollTo,
  };
}

function useCarouselNavigation(api: EmblaCarouselType | undefined) {
  const subscribe = React.useCallback(
    (onStoreChange: () => void) => {
      if (!api) return () => undefined;
      const events = ["select", "reInit", "resize", "settle"] as const;
      events.forEach((event) => api.on(event, onStoreChange));

      return () => {
        events.forEach((event) => api.off(event, onStoreChange));
      };
    },
    [api],
  );

  const selectedIndex = React.useSyncExternalStore(
    subscribe,
    () => api?.selectedScrollSnap() ?? 0,
    () => 0,
  );

  const slideCount = React.useSyncExternalStore(
    subscribe,
    () => api?.scrollSnapList().length ?? 0,
    () => 0,
  );

  const canScrollPrev = React.useSyncExternalStore(
    subscribe,
    () => api?.canScrollPrev() ?? false,
    () => false,
  );

  const canScrollNext = React.useSyncExternalStore(
    subscribe,
    () => api?.canScrollNext() ?? false,
    () => false,
  );

  return { selectedIndex, slideCount, canScrollPrev, canScrollNext };
}

function mergeRefs<T>(
  localRef: React.RefObject<T | null>,
  forwardedRef: React.ForwardedRef<T>,
) {
  return (node: T | null) => {
    localRef.current = node;

    if (isFunctionProp(forwardedRef)) forwardedRef(node);
    else if (forwardedRef) forwardedRef.current = node;
  };
}

const Carousel = React.forwardRef<HTMLDivElement, CarouselProps>(
  (inputProps, ref) => {
    const {
      className,
      variant,
      orientation,
      children,
      props,
      containerRef,
      liveRegionRef,
      handleMouseEnter,
      handleMouseLeave,
      handleKeyDown,
      contextValue,
    } = useCarouselState(inputProps);

    const { main, overlayNav, rest } = splitCarouselChildren(children);

    return (
      <CarouselContext.Provider value={contextValue}>
        {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- The carousel region delegates arrow-key navigation and hover autoplay control; individual slides and navigation buttons retain their own interaction semantics. */}
        <div
          ref={mergeRefs(containerRef, ref)}
          data-slot="carousel"
          className={cn(carouselVariants({ variant, orientation, className }))}

          // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- The named region preserves the component's div root, layout, and public DOM ref contract.
          role="region"
          aria-roledescription="carousel"
          aria-label={props["aria-label"] || "Image carousel"}
          onKeyDown={(e) => {
            handleKeyDown(e);
            props.onKeyDown?.(e);
          }}
          onMouseEnter={(e) => {
            handleMouseEnter();
            props.onMouseEnter?.(e);
          }}
          onMouseLeave={(e) => {
            handleMouseLeave();
            props.onMouseLeave?.(e);
          }}
          {...omitComponentProps(props, [
            "onKeyDown",
            "onMouseEnter",
            "onMouseLeave",
          ] as const)}
        >
          <div
            ref={liveRegionRef}
            aria-live="polite"
            aria-atomic="true"
            className="sr-only"
          />
          <div className="relative">
            {main}
            {overlayNav}
          </div>
          {rest}
        </div>
      </CarouselContext.Provider>
    );
  },
);

Carousel.displayName = "Carousel";

const CarouselContent = React.forwardRef<HTMLDivElement, CarouselContentProps>(
  ({ className, children, ...props }, ref) => {
    const carouselContext = useCarousel();
    const { emblaRef, orientation, variant } = carouselContext;

    const indexedChildren = React.useMemo(() => {
      const cursor = { index: 0 };

      const injectIndex = (node: React.ReactNode): React.ReactNode => {
        if (!React.isValidElement(node)) return node;

        if (node.type === React.Fragment) {
          // SAFETY: Fragment children are only React elements by the same
          // isValidElement guard in injectIndex before recursion.
          const fragmentChildren = React.Children.map(
            (node as React.ReactElement<{ children: React.ReactNode }>).props
              .children,
            injectIndex,
          );

          return (
            <React.Fragment key={node.key}>{fragmentChildren}</React.Fragment>
          );
        }

        if (node.type === CarouselItem) {
          const index = cursor.index;
          cursor.index += 1;

          // SAFETY: node is a valid CarouselItem element (isValidElement guard
          // above), so cloning with an extra index prop is type-safe.
          return React.cloneElement(
            node as React.ReactElement<{ index: number }>,
            { index },
          );
        }

        return node;
      };

      return React.Children.map(children, injectIndex);
    }, [children]);

    return (
      <div
        ref={emblaRef}
        data-slot="carousel-viewport"
        className="overflow-hidden"
      >
        <div
          ref={ref}
          data-slot="carousel-content"
          className={cn(
            carouselContentVariants({ orientation, variant, className }),
          )}
          {...props}
        >
          {indexedChildren}
        </div>
      </div>
    );
  },
);

CarouselContent.displayName = "CarouselContent";

const CarouselItem = React.forwardRef<HTMLDivElement, CarouselItemProps>(
  ({ className, variant, index = 0, children, ...props }, ref) => {
    const carouselContext = useCarousel();

    const {
      carouselId,
      selectedIndex,
      slideCount,
      variant: contextVariant,
      prefersReducedMotion,
    } = carouselContext;

    const itemRef = React.useRef<HTMLDivElement>(null);
    const itemVariant = variant ?? contextVariant ?? "default";
    const isActive = index === selectedIndex;
    const isFade = itemVariant === "fade";
    const isHiddenFadeSlide = isFade && !isActive;
    const isZoom = itemVariant === "zoom";
    const isFlip = itemVariant === "flip";

    useGSAP(() => {
      if (!itemRef.current) return;

      if (prefersReducedMotion) return;

      if (isZoom) {
        gsap.to(itemRef.current, {
          scale: isActive ? 1 : 0.8,
          opacity: isActive ? 1 : 0.3,
          duration: 0.5,
          ease: "power2.out",
          overwrite: true,
        });
      }

      if (isFlip) {
        const rotationY = isActive ? 0 : 180;
        gsap.to(itemRef.current, {
          rotationY,
          duration: 0.6,
          ease: "back.out(1.7)",
          overwrite: true,
        });
      }
    }, [isActive, isZoom, isFlip, prefersReducedMotion]);

    return (
      <div
        ref={mergeRefs(itemRef, ref)}
        data-slot="carousel-item"
        id={`carousel-slide-${carouselId}-${index}`}
        role="tabpanel"
        aria-roledescription="slide"
        aria-label={`Slide ${index + 1} of ${slideCount}`}
        aria-hidden={isHiddenFadeSlide ? true : undefined}
        inert={isHiddenFadeSlide ? true : undefined}
        className={cn(
          carouselItemVariants({ variant: itemVariant, className }),
          isFade && (isActive ? "opacity-100 z-10" : "opacity-0 z-0"),
          isFlip && "transform-style-3d backface-hidden",
        )}
        {...props}
      >
        {children}
      </div>
    );
  },
);

CarouselItem.displayName = "CarouselItem";

const CarouselPrevious = React.forwardRef<
  HTMLButtonElement,
  CarouselPreviousProps
>(({ className, variant, position = "absolute", onClick, ...props }, ref) => {
  const carouselContext = React.useContext(CarouselContext);
  const scrollPrev = carouselContext?.scrollPrev ?? (() => {});
  const canScrollPrev = carouselContext?.canScrollPrev ?? false;
  const orientation = carouselContext?.orientation ?? "horizontal";

  return (
    <button
      ref={ref}
      data-slot="carousel-previous"
      type="button"
      disabled={!canScrollPrev}
      className={cn(
        carouselButtonVariants({ variant, position, className }),
        position === "absolute" &&
          (orientation === "horizontal"
            ? "left-4 top-1/2 -translate-y-1/2"
            : "top-4 left-1/2 -translate-x-1/2 rotate-90"),
      )}
      onClick={(e) => {
        scrollPrev();
        onClick?.(e);
      }}
      aria-label="Go to previous slide"
      {...props}
    >
      <IconChevronLeft className="h-4 w-4" aria-hidden="true" />
    </button>
  );
});

CarouselPrevious.displayName = "CarouselPrevious";

const CarouselNext = React.forwardRef<HTMLButtonElement, CarouselNextProps>(
  ({ className, variant, position = "absolute", onClick, ...props }, ref) => {
    const carouselContext = React.useContext(CarouselContext);
    const scrollNext = carouselContext?.scrollNext ?? (() => {});
    const canScrollNext = carouselContext?.canScrollNext ?? false;
    const orientation = carouselContext?.orientation ?? "horizontal";

    return (
      <button
        ref={ref}
        data-slot="carousel-next"
        type="button"
        disabled={!canScrollNext}
        className={cn(
          carouselButtonVariants({ variant, position, className }),
          position === "absolute" &&
            (orientation === "horizontal"
              ? "right-4 top-1/2 -translate-y-1/2"
              : "bottom-4 left-1/2 -translate-x-1/2 rotate-90"),
        )}
        onClick={(e) => {
          scrollNext();
          onClick?.(e);
        }}
        aria-label="Go to next slide"
        {...props}
      >
        <IconChevronRight className="h-4 w-4" aria-hidden="true" />
      </button>
    );
  },
);

CarouselNext.displayName = "CarouselNext";

const CarouselDots = React.forwardRef<HTMLDivElement, CarouselDotsProps>(
  ({ className, count, children, ...props }, ref) => {
    const carouselContext = useCarousel();
    const { carouselId, slideCount, selectedIndex } = carouselContext;
    const dotCount = count ?? slideCount;

    return (
      <div
        ref={ref}
        data-slot="carousel-dots"
        id={`carousel-dots-${carouselId}`}
        role="tablist"
        aria-label="Slide navigation"
        className={cn("flex items-center justify-center gap-1", className)}
        {...props}
      >
        {children ??
          Array.from({ length: dotCount }, (_, snapIndex) => snapIndex).map(
            (snapIndex) => (
              <CarouselDot
                key={snapIndex}
                index={snapIndex}
                isActive={snapIndex === selectedIndex}
              />
            ),
          )}
      </div>
    );
  },
);

CarouselDots.displayName = "CarouselDots";

const CarouselDot = React.forwardRef<HTMLButtonElement, CarouselDotProps>(
  ({ className, index, isActive, onClick, ...props }, ref) => {
    const carouselContext = useCarousel();
    const { carouselId, scrollTo } = carouselContext;

    return (
      <button
        ref={ref}
        data-slot="carousel-dot"
        type="button"
        id={`carousel-dot-${carouselId}-${index}`}
        role="tab"
        aria-selected={isActive}
        aria-controls={`carousel-slide-${carouselId}-${index}`}
        aria-label={`Go to slide ${index + 1}`}
        className="h-11 w-11 flex items-center justify-center"
        onClick={(e) => {
          scrollTo(index);
          onClick?.(e);
        }}
        {...props}
      >
        <span
          className={cn(
            carouselDotVariants({
              state: isActive ? "active" : "inactive",
              className,
            }),
          )}
        />
      </button>
    );
  },
);

CarouselDot.displayName = "CarouselDot";

const CarouselAutoplayButton = React.forwardRef<
  HTMLButtonElement,
  CarouselAutoplayButtonProps
>(
  (
    { className, isPlaying: isPlayingProp, onToggle, onClick, ...props },
    ref,
  ) => {
    const carouselContext = React.useContext(CarouselContext);
    const isAutoPlaying = carouselContext?.isAutoPlaying ?? false;
    const toggleAutoplay = carouselContext?.toggleAutoplay ?? (() => {});
    const playing = isPlayingProp ?? isAutoPlaying;

    return (
      <button
        ref={ref}
        data-slot="carousel-autoplay-button"
        type="button"
        className={cn(
          "inline-flex h-10 w-10 items-center justify-center rounded-full bg-background/80 p-0 text-foreground shadow-md backdrop-blur-sm transition-[background-color,box-shadow,color] hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
          className,
        )}
        onClick={(e) => {
          onToggle?.();
          toggleAutoplay();
          onClick?.(e);
        }}
        aria-label={
          playing ? "Pause automatic slideshow" : "Play automatic slideshow"
        }
        aria-pressed={playing}
        {...props}
      >
        {playing ? (
          <IconPlayerPause className="h-4 w-4" aria-hidden="true" />
        ) : (
          <IconPlayerPlay className="h-4 w-4" aria-hidden="true" />
        )}
      </button>
    );
  },
);

CarouselAutoplayButton.displayName = "CarouselAutoplayButton";

const CarouselProgressBar = React.forwardRef<
  HTMLDivElement,
  CarouselProgressBarProps
>(({ className, animated = true, ...props }, ref) => {
  const { emblaApi, prefersReducedMotion } = useCarousel();
  const barRef = React.useRef<HTMLDivElement>(null);
  const fillRef = React.useRef<HTMLDivElement>(null);
  const scrollRafRef = React.useRef(0);

  // Scroll progress is painted imperatively: setState per scroll frame caused
  // a React render storm (visible flicker at fast scroll) racing embla's own
  // transform updates. aria-valuenow syncs on discrete events only.
  React.useEffect(() => {
    if (!emblaApi) return;

    const paint = () => {
      const progress = emblaApi.scrollProgress();

      if (fillRef.current) {
        fillRef.current.style.transform = `scaleX(${progress})`;
      }

      barRef.current?.setAttribute(
        "aria-valuenow",
        String(Math.round(progress * 100)),
      );
    };

    const onScroll = () => {
      cancelAnimationFrame(scrollRafRef.current);
      scrollRafRef.current = requestAnimationFrame(paint);
    };

    paint();

    emblaApi.on("scroll", onScroll);
    emblaApi.on("select", paint);
    emblaApi.on("resize", paint);
    emblaApi.on("reInit", paint);

    return () => {
      cancelAnimationFrame(scrollRafRef.current);
      emblaApi.off("scroll", onScroll);
      emblaApi.off("select", paint);
      emblaApi.off("resize", paint);
      emblaApi.off("reInit", paint);
    };
  }, [emblaApi]);

  return (
    <div
      ref={mergeRefs(barRef, ref)}
      data-slot="carousel-progress-bar"
      className={cn(
        "h-1 w-full overflow-hidden rounded-full bg-muted",
        className,
      )}

      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- This custom progress display retains its visual geometry and ARIA value attributes; native progress has different rendering.
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={0}
      aria-label="Carousel scroll progress"
      {...props}
    >
      <div
        ref={fillRef}
        className={cn(
          "h-full w-full origin-left rounded-full bg-primary",
          // transform-only transition: interruptible, no layout, §5-safe.
          animated &&
            !prefersReducedMotion &&
            "transition-transform duration-150 ease-out",
        )}
        style={{ transform: "scaleX(0)" }}
      />
    </div>
  );
});

CarouselProgressBar.displayName = "CarouselProgressBar";

const CarouselThumbnails = React.forwardRef<
  HTMLDivElement,
  CarouselThumbnailsProps
>(({ className, images, ...props }, ref) => {
  const { selectedIndex, scrollTo, prefersReducedMotion } = useCarousel();
  const thumbnailsRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (thumbnailsRef.current) {
      // SAFETY: children[selectedIndex] is a button element rendered by this
      // component at that index; HTMLCollection indexing matches render order.
      const thumbnail = thumbnailsRef.current.children[
        selectedIndex
      ] as HTMLElement;

      if (thumbnail) {
        thumbnail.scrollIntoView({
          behavior: prefersReducedMotion ? "auto" : "smooth",
          block: "nearest",
          inline: "center",
        });
      }
    }
  }, [selectedIndex, prefersReducedMotion]);

  return (
    <div
      ref={ref}
      data-slot="carousel-thumbnails"
      className={cn(
        "flex gap-2 overflow-x-auto py-2 scrollbar-thin scrollbar-thumb-muted",
        className,
      )}
      role="tablist"
      aria-label="Thumbnail navigation"
      {...props}
    >
      <div ref={thumbnailsRef} className="flex gap-2">
        {withOccurrenceKeys(images, (image) =>
          JSON.stringify([image.src, image.alt]),
        ).map(({ item: image, key }, index) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={index === selectedIndex}
            aria-label={`View ${image.alt}`}
            className={cn(
              "relative h-16 w-16 shrink-0 overflow-hidden rounded-md border-2 transition-[border-color,box-shadow,opacity] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
              index === selectedIndex
                ? "border-primary ring-2 ring-primary/20"
                : "border-transparent opacity-60 hover:opacity-100",
            )}
            onClick={() => scrollTo(index)}
          >
            <img
              src={image.src}
              alt={image.alt}
              className="h-full w-full object-cover"
            />
          </button>
        ))}
      </div>
    </div>
  );
});

CarouselThumbnails.displayName = "CarouselThumbnails";

const LIGHTBOX_SLIDESHOW_MS = 4000;

function useLightboxFullscreen(
  popupRef: React.RefObject<HTMLDivElement | null>,
) {
  const [isFullscreen, setIsFullscreen] = React.useState(false);

  React.useEffect(() => {
    const sync = () => setIsFullscreen(Boolean(document.fullscreenElement));

    document.addEventListener("fullscreenchange", sync);

    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);

  const toggleFullscreen = React.useCallback(() => {
    if (typeof document === "undefined") return;

    if (document.fullscreenElement) {
      void document.exitFullscreen?.().catch(() => {});

      return;
    }

    const target = popupRef.current ?? document.documentElement;
    void target.requestFullscreen?.().catch(() => {});
  }, [popupRef]);

  return { isFullscreen, toggleFullscreen };
}

function useLightboxSlideshow({
  open,
  isPlaying,
  imagesLength,
  prefersReducedMotion,
  goToNext,
  progressRef,
}: {
  open: boolean;
  isPlaying: boolean;
  imagesLength: number;
  prefersReducedMotion: boolean;
  goToNext: () => void;
  progressRef: React.RefObject<HTMLDivElement | null>;
}) {
  React.useEffect(() => {
    if (!open || !isPlaying || imagesLength <= 1) return;

    const timer = window.setInterval(goToNext, LIGHTBOX_SLIDESHOW_MS);

    return () => window.clearInterval(timer);
  }, [open, isPlaying, imagesLength, goToNext]);

  useGSAP(
    () => {
      const bar = progressRef.current;

      if (!bar) return;

      gsap.killTweensOf(bar);

      if (!open || !isPlaying || imagesLength <= 1 || prefersReducedMotion) {
        gsap.set(bar, { scaleX: 0 });

        return;
      }

      gsap.fromTo(
        bar,
        { scaleX: 0 },
        {
          scaleX: 1,
          duration: LIGHTBOX_SLIDESHOW_MS / 1000,
          ease: "none",
          repeat: -1,
        },
      );
    },
    { dependencies: [open, isPlaying, imagesLength, prefersReducedMotion] },
  );
}

function useLightboxEntranceAnimation({
  open,
  prefersReducedMotion,
  backdropRef,
  containerRef,
}: {
  open: boolean;
  prefersReducedMotion: boolean;
  backdropRef: React.RefObject<HTMLDivElement | null>;
  containerRef: React.RefObject<HTMLDivElement | null>;
}) {
  useGSAP(
    () => {
      if (!open || prefersReducedMotion) return;

      if (backdropRef.current) {
        gsap.fromTo(
          backdropRef.current,
          { opacity: 0 },
          { opacity: 1, duration: 0.24, ease: "power2.out" },
        );
      }

      if (containerRef.current) {
        gsap.fromTo(
          containerRef.current,
          { opacity: 0, scale: 0.96 },
          {
            opacity: 1,
            scale: 1,
            duration: 0.28,
            ease: "power3.out",
            clearProps: "scale,opacity",
          },
        );
      }
    },
    { dependencies: [open, prefersReducedMotion] },
  );
}

function useLightboxChromeState(
  open: boolean,
  imagesLength: number,
  prefersReducedMotion: boolean,
  goToNext: () => void,
  popupRef: React.RefObject<HTMLDivElement | null>,
  progressRef: React.RefObject<HTMLDivElement | null>,
) {
  const [showKeyboardHelp, setShowKeyboardHelp] = React.useState(false);
  const [isSlideshowPlaying, setIsSlideshowPlaying] = React.useState(false);
  const [chromeHidden, setChromeHidden] = React.useState(false);
  const { isFullscreen, toggleFullscreen } = useLightboxFullscreen(popupRef);

  useLightboxSlideshow({
    open,
    isPlaying: isSlideshowPlaying,
    imagesLength,
    prefersReducedMotion,
    goToNext,
    progressRef,
  });

  const toggleSlideshow = React.useCallback(
    () => setIsSlideshowPlaying((prev) => !prev),
    [],
  );

  const toggleChrome = React.useCallback(
    () => setChromeHidden((prev) => !prev),
    [],
  );

  return {
    showKeyboardHelp,
    setShowKeyboardHelp,
    isSlideshowPlaying,
    setIsSlideshowPlaying,
    toggleSlideshow,
    chromeHidden,
    setChromeHidden,
    toggleChrome,
    isFullscreen,
    toggleFullscreen,
  };
}

function useLightboxNavigation({
  imagesLength,
  initialIndex,
  emblaApi,
  resetTransform,
}: {
  imagesLength: number;
  initialIndex: number;
  emblaApi: EmblaCarouselType | undefined;
  resetTransform: () => void;
}) {
  const [currentIndex, setCurrentIndex] = React.useState(initialIndex);

  const goToImage = React.useCallback(
    (index: number) => {
      if (imagesLength === 0) return;

      const next = ((index % imagesLength) + imagesLength) % imagesLength;

      setCurrentIndex(next);
      resetTransform();
      emblaApi?.scrollTo(next);
    },
    [emblaApi, imagesLength, resetTransform],
  );

  const safeIndex =
    imagesLength > 0
      ? ((currentIndex % imagesLength) + imagesLength) % imagesLength
      : 0;

  const goToNext = React.useCallback(
    () => goToImage(safeIndex + 1),
    [goToImage, safeIndex],
  );

  return { currentIndex: safeIndex, setCurrentIndex, goToImage, goToNext };
}

function useLightboxRefs() {
  const popupRef = React.useRef<HTMLDivElement>(null);
  const backdropRef = React.useRef<HTMLDivElement>(null);
  const imageRef = React.useRef<HTMLImageElement>(null);
  const containerRef = React.useRef<HTMLDivElement>(null);
  const progressRef = React.useRef<HTMLDivElement>(null);

  return { popupRef, backdropRef, imageRef, containerRef, progressRef };
}

function useCarouselLightboxState({
  images,
  initialIndex,
  open,
  onOpenChange,
}: {
  images: CarouselLightboxProps["images"];
  initialIndex: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { emblaApi, prefersReducedMotion } = useCarousel();
  const refs = useLightboxRefs();

  const zoomPan = useLightboxZoomAndPan({
    imageRef: refs.imageRef,
    containerRef: refs.containerRef,
    prefersReducedMotion,
  });

  const nav = useLightboxNavigation({
    imagesLength: images.length,
    initialIndex,
    emblaApi,
    resetTransform: zoomPan.resetTransform,
  });

  const chrome = useLightboxChromeState(
    open,
    images.length,
    prefersReducedMotion,
    nav.goToNext,
    refs.popupRef,
    refs.progressRef,
  );

  const touch = useLightboxTouch({
    zoom: zoomPan.zoom,
    position: zoomPan.position,
    currentIndex: nav.currentIndex,
    setZoom: zoomPan.setZoom,
    setPosition: zoomPan.setPosition,
    goToImage: nav.goToImage,
    onOpenChange,
  });

  useResetCarouselLightboxSession({
    open,
    initialIndex,
    setCurrentIndex: nav.setCurrentIndex,
    zoomPan,
    setSwipeOffset: touch.setSwipeOffset,
    chrome,
  });

  useLightboxEntranceAnimation({
    open,
    prefersReducedMotion,
    backdropRef: refs.backdropRef,
    containerRef: refs.containerRef,
  });

  const actions = useLightboxActions({
    images,
    currentIndex: nav.currentIndex,
    goToImage: nav.goToImage,
    zoomPan,
    chrome,
  });

  return {
    prefersReducedMotion,
    currentIndex: nav.currentIndex,
    ...chrome,
    ...refs,
    goToImage: nav.goToImage,
    zoomPan,
    touch,
    actions,
  };
}

const CarouselLightbox = React.forwardRef<
  HTMLDivElement,
  CarouselLightboxProps
>(
  (
    { className, images, initialIndex = 0, open, onOpenChange, ...props },
    ref,
  ) => {
    const state = useCarouselLightboxState({
      images,
      initialIndex,
      open,
      onOpenChange,
    });

    const { popupRef, backdropRef, progressRef, containerRef, imageRef } =
      state;

    const activeTitle = images[state.currentIndex]?.title;

    return (
      <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Backdrop
            ref={backdropRef}
            data-slot="carousel-lightbox-backdrop"
            className="fixed inset-0 z-50 bg-black/95 backdrop-blur-md"
          />
          <DialogPrimitive.Popup
            ref={mergeRefs(popupRef, ref)}
            data-slot="carousel-lightbox"
            className={cn("fixed inset-0 z-50 outline-none", className)}
            onKeyDown={state.actions.handleKeyDown}
            {...props}
          >
            <DialogPrimitive.Title className="sr-only">
              {activeTitle || "Image lightbox"}
            </DialogPrimitive.Title>
            <div className="pointer-events-none absolute inset-0">
              <div className="pointer-events-auto relative flex h-full w-full items-center justify-center">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 z-60 h-1 bg-white/10"
                >
                  <div
                    ref={progressRef}
                    className="h-full w-full origin-left bg-white/90"
                    style={{ transform: "scaleX(0)" }}
                  />
                </div>
                <LightboxViewport
                  containerRef={containerRef}
                  imageRef={imageRef}
                  images={images}
                  currentIndex={state.currentIndex}
                  prefersReducedMotion={state.prefersReducedMotion}
                  zoomPan={state.zoomPan}
                  touch={state.touch}
                  onBackdropClick={() => onOpenChange(false)}
                />
                <LightboxChrome
                  imagesLength={images.length}
                  activeTitle={activeTitle}
                  state={state}
                  onClose={() => onOpenChange(false)}
                />
                <LightboxBottomDock
                  images={images}
                  currentIndex={state.currentIndex}
                  activeTitle={activeTitle}
                  chromeHidden={state.chromeHidden}
                  prefersReducedMotion={state.prefersReducedMotion}
                  goToImage={state.goToImage}
                />
              </div>
            </div>
            {state.showKeyboardHelp && (
              <LightboxKeyboardHelp
                onClose={() => state.setShowKeyboardHelp(false)}
              />
            )}
          </DialogPrimitive.Popup>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    );
  },
);

CarouselLightbox.displayName = "CarouselLightbox";

const CarouselImage = React.forwardRef<HTMLImageElement, CarouselImageProps>(
  (
    {
      src,
      alt,
      loading = "lazy",
      showSkeleton = true,
      skeletonClassName,
      errorClassName,
      errorContent,
      className,
      onLoad,
      onError,
      ...props
    },
    ref,
  ) => {
    const [prevSrc, setPrevSrc] = React.useState(src);
    const [isLoading, setIsLoading] = React.useState(true);
    const [error, setError] = React.useState(false);

    if (src !== prevSrc) {
      setPrevSrc(src);
      setIsLoading(true);
      setError(false);
    }

    const handleLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
      setIsLoading(false);
      setError(false);
      onLoad?.(e);
    };

    const handleError = (e: React.SyntheticEvent<HTMLImageElement>) => {
      setIsLoading(false);
      setError(true);
      onError?.(e);
    };

    return (
      <div data-slot="carousel-image" className="relative w-full h-full">
        {isLoading && showSkeleton && (
          <div
            className={cn(
              "absolute inset-0 bg-muted animate-pulse motion-reduce:animate-none",
              skeletonClassName,
            )}
          >
            <IconPhoto className="absolute inset-0 m-auto h-8 w-8 text-muted-foreground/20" />
          </div>
        )}
        {error && (
          <div
            className={cn(
              "absolute inset-0 flex items-center justify-center bg-muted",
              errorClassName,
            )}
          >
            {errorContent || (
              <div className="flex flex-col items-center gap-2 text-muted-foreground">
                <IconAlertCircle className="h-8 w-8" />
                <span className="text-sm">Failed to load</span>
              </div>
            )}
          </div>
        )}
        <img
          ref={ref}
          src={src}
          alt={alt}
          loading={loading}
          onLoad={handleLoad}
          onError={handleError}
          className={cn(
            "w-full h-full object-cover",
            isLoading && "opacity-0",
            error && "hidden",
            className,
          )}
          {...props}
        />
      </div>
    );
  },
);

CarouselImage.displayName = "CarouselImage";

const CarouselCounter = React.forwardRef<HTMLDivElement, CarouselCounterProps>(
  ({ className, ...props }, ref) => {
    const { selectedIndex, slideCount } = useCarousel();

    return (
      <div
        ref={ref}
        data-slot="carousel-counter"

        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- This existing live region preserves its block layout and div ref contract; output introduces form-associated semantics.
        role="status"
        aria-live="polite"
        className={cn("text-sm tabular-nums text-muted-foreground", className)}
        {...props}
      >
        {slideCount > 0 ? selectedIndex + 1 : 0} / {slideCount}
      </div>
    );
  },
);

CarouselCounter.displayName = "CarouselCounter";

interface KiraCarouselProps extends Omit<CarouselProps, "children"> {
  items: React.ReactNode[];
  /** Render navigation arrows overlaying the slides. */
  arrows?: boolean;
  /** Render dot indicators under the slides. */
  dots?: boolean;
  /** Render a real scroll-progress bar under the slides. */
  progressBar?: boolean;
  /** Render a "1 / N" live counter. */
  counter?: boolean;
  /** Enable autoplay and render a play/pause button. */
  autoplay?: boolean;
  /** Thumbnail strip driven by `thumbnailImages`. */
  thumbnails?: boolean;
  thumbnailImages?: { src: string; alt: string }[];
  itemClassName?: string;
}

/**
 * One-import composed carousel: slides + arrows + dots + progress + counter +
 * autoplay + thumbnails behind boolean switches. CarouselLightbox stays
 * standalone (modal concerns don't compose into an inline region).
 */
function KiraCarousel(inputProps: KiraCarouselProps) {
  const {
    items,
    arrows,
    dots,
    progressBar,
    counter,
    autoplay,
    thumbnails,
    thumbnailImages,
    itemClassName,
    className,
    ...props
  } = resolveComponentDefaults(inputProps, {
    arrows: true,
    dots: true,
    progressBar: false,
    counter: false,
    autoplay: false,
    thumbnails: false,
  });

  return (
    <Carousel className={className} autoplay={autoplay} {...props}>
      <CarouselContent>
        {React.Children.map(items, (item) => (
          <CarouselItem className={itemClassName}>{item}</CarouselItem>
        ))}
      </CarouselContent>
      {arrows && <CarouselPrevious />}
      {arrows && <CarouselNext />}
      {counter && <CarouselCounter className="mt-2 text-center" />}
      {dots && <CarouselDots className="mt-4" />}
      {progressBar && <CarouselProgressBar className="mt-2" />}
      {autoplay && (
        <div className="mt-2 flex justify-center">
          <CarouselAutoplayButton />
        </div>
      )}
      {thumbnails && thumbnailImages && (
        <CarouselThumbnails className="mt-2" images={thumbnailImages} />
      )}
    </Carousel>
  );
}

KiraCarousel.displayName = "KiraCarousel";

export {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselPrevious,
  CarouselNext,
  CarouselDots,
  CarouselDot,
  CarouselAutoplayButton,
  CarouselProgressBar,
  CarouselThumbnails,
  CarouselLightbox,
  CarouselImage,
  CarouselCounter,
  KiraCarousel,
  useCarousel,
  useCarouselApi,
  carouselVariants,
  carouselContentVariants,
  carouselItemVariants,
  carouselButtonVariants,
  carouselDotVariants,
};

export type {
  CarouselProps,
  CarouselContentProps,
  CarouselItemProps,
  CarouselPreviousProps,
  CarouselNextProps,
  CarouselDotsProps,
  CarouselDotProps,
  CarouselAutoplayButtonProps,
  CarouselProgressBarProps,
  CarouselThumbnailsProps,
  CarouselLightboxProps,
  CarouselImageProps,
  CarouselCounterProps,
  KiraCarouselProps,
};

const LIGHTBOX_CHROME_BUTTON_CLASS =
  "inline-flex h-8 w-8 items-center justify-center rounded-full text-white/85 transition-[background-color,color,transform] hover:bg-white/15 hover:text-white active:scale-95 motion-reduce:transition-none motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:pointer-events-none disabled:opacity-40";

const LIGHTBOX_SHORTCUTS = [
  ["← / →", "Previous / Next image"],
  ["+ / −", "Zoom in / out"],
  ["Scroll", "Wheel zoom"],
  ["0", "Reset zoom & rotation"],
  ["R", "Rotate 90° clockwise"],
  ["Space", "Play / pause slideshow"],
  ["F", "Toggle fullscreen"],
  ["H", "Hide / show controls"],
  ["?", "Toggle shortcuts"],
  ["Esc", "Close help or lightbox"],
] as const;

type LightboxState = ReturnType<typeof useCarouselLightboxState>;

function LightboxIconButton({
  label,
  disabled,
  pressed,
  onClick,
  children,
}: {
  label: string;
  disabled?: boolean;
  pressed?: boolean;
  onClick: () => void | Promise<void>;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      className={LIGHTBOX_CHROME_BUTTON_CLASS}
      onClick={onClick}
      disabled={disabled}
      aria-pressed={pressed}
      aria-label={label}
    >
      {children}
    </button>
  );
}

function LightboxZoomControls({ zoomPan }: { zoomPan: LightboxZoomPan }) {
  const isTransformed = zoomPan.zoom > 1 || zoomPan.rotation % 360 !== 0;

  return (
    <>
      <LightboxIconButton
        label="Zoom out"
        disabled={zoomPan.zoom <= 1}
        onClick={() => zoomPan.setZoom((prev) => Math.max(prev - 0.5, 1))}
      >
        <IconZoomOut className="h-4 w-4" aria-hidden="true" />
      </LightboxIconButton>
      <button
        type="button"
        onClick={zoomPan.resetTransform}
        disabled={!isTransformed}
        aria-label="Reset zoom and rotation"
        className="min-w-12 rounded-full px-2 py-1 text-center text-xs font-medium tabular-nums text-white/90 transition-colors hover:bg-white/15 disabled:pointer-events-none disabled:opacity-80"
      >
        {Math.round(zoomPan.zoom * 100)}%
      </button>
      <LightboxIconButton
        label="Zoom in"
        disabled={zoomPan.zoom >= 4}
        onClick={() => zoomPan.setZoom((prev) => Math.min(prev + 0.5, 4))}
      >
        <IconZoomIn className="h-4 w-4" aria-hidden="true" />
      </LightboxIconButton>
      <LightboxIconButton
        label="Reset view"
        disabled={!isTransformed}
        onClick={zoomPan.resetTransform}
      >
        <IconZoomReset className="h-4 w-4" aria-hidden="true" />
      </LightboxIconButton>
    </>
  );
}

function LightboxToolbar({ state }: { state: LightboxState }) {
  const { zoomPan, actions } = state;

  return (
    <div className="flex items-center gap-1 rounded-full border border-white/15 bg-zinc-900/75 px-2 py-1 shadow-2xl backdrop-blur-xl">
      <LightboxZoomControls zoomPan={zoomPan} />
      <div className="mx-1 h-4 w-px bg-white/20" aria-hidden="true" />
      <LightboxIconButton
        label="Rotate clockwise"
        onClick={zoomPan.rotateClockwise}
      >
        <IconRotateClockwise className="h-4 w-4" aria-hidden="true" />
      </LightboxIconButton>
      <LightboxIconButton
        label={state.isSlideshowPlaying ? "Pause slideshow" : "Play slideshow"}
        pressed={state.isSlideshowPlaying}
        onClick={state.toggleSlideshow}
      >
        {state.isSlideshowPlaying ? (
          <IconPlayerPause className="h-4 w-4" aria-hidden="true" />
        ) : (
          <IconPlayerPlay className="h-4 w-4" aria-hidden="true" />
        )}
      </LightboxIconButton>
      <LightboxIconButton
        label={state.isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
        pressed={state.isFullscreen}
        onClick={state.toggleFullscreen}
      >
        {state.isFullscreen ? (
          <IconMinimize className="h-4 w-4" aria-hidden="true" />
        ) : (
          <IconMaximize className="h-4 w-4" aria-hidden="true" />
        )}
      </LightboxIconButton>
      <LightboxIconButton
        label={state.chromeHidden ? "Show controls" : "Hide controls"}
        pressed={state.chromeHidden}
        onClick={state.toggleChrome}
      >
        {state.chromeHidden ? (
          <IconEye className="h-4 w-4" aria-hidden="true" />
        ) : (
          <IconEyeOff className="h-4 w-4" aria-hidden="true" />
        )}
      </LightboxIconButton>
      <div className="mx-1 h-4 w-px bg-white/20" aria-hidden="true" />
      <LightboxIconButton
        label="Download image"
        onClick={actions.handleDownload}
      >
        <IconDownload className="h-4 w-4" aria-hidden="true" />
      </LightboxIconButton>
      <LightboxIconButton
        label={actions.copied ? "Image link copied" : "Share image"}
        onClick={actions.handleShare}
      >
        {actions.copied ? (
          <IconCheck className="h-4 w-4 text-emerald-400" aria-hidden="true" />
        ) : (
          <IconShare className="h-4 w-4" aria-hidden="true" />
        )}
      </LightboxIconButton>
      <LightboxIconButton
        label="Show keyboard shortcuts"
        onClick={() => state.setShowKeyboardHelp((prev) => !prev)}
      >
        <IconKeyboard className="h-4 w-4" aria-hidden="true" />
      </LightboxIconButton>
    </div>
  );
}

type LightboxZoomPan = ReturnType<typeof useLightboxZoomAndPan>;

function LightboxSideArrows({
  imagesLength,
  currentIndex,
  chromeHidden,
  chromeFadeClass,
  goToImage,
}: {
  imagesLength: number;
  currentIndex: number;
  chromeHidden: boolean;
  chromeFadeClass: string;
  goToImage: (index: number) => void;
}) {
  if (imagesLength <= 1) return null;

  const arrowClass = cn(
    "absolute top-1/2 z-50 inline-flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-zinc-900/65 text-white shadow-xl backdrop-blur-md transition-[background-color,transform,opacity] hover:scale-105 hover:bg-zinc-800/90 active:scale-95 motion-reduce:transition-none motion-reduce:hover:scale-100 motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white",
    chromeFadeClass,
  );

  return (
    <>
      <button
        type="button"
        className={cn(arrowClass, "left-4")}
        onClick={() => goToImage(currentIndex - 1)}
        aria-label="Previous image"
        aria-hidden={chromeHidden || undefined}
        inert={chromeHidden || undefined}
      >
        <IconChevronLeft className="h-6 w-6" aria-hidden="true" />
      </button>
      <button
        type="button"
        className={cn(arrowClass, "right-4")}
        onClick={() => goToImage(currentIndex + 1)}
        aria-label="Next image"
        aria-hidden={chromeHidden || undefined}
        inert={chromeHidden || undefined}
      >
        <IconChevronRight className="h-6 w-6" aria-hidden="true" />
      </button>
    </>
  );
}

function LightboxChrome({
  imagesLength,
  activeTitle,
  state,
  onClose,
}: {
  imagesLength: number;
  activeTitle?: string;
  state: LightboxState;
  onClose: () => void;
}) {
  const chromeFadeClass = cn(
    "transition-opacity duration-200 motion-reduce:transition-none",
    state.chromeHidden && "pointer-events-none opacity-0",
  );

  return (
    <>
      <div
        className={cn(
          "pointer-events-none absolute inset-x-0 top-0 z-40 h-24 bg-gradient-to-b from-black/70 via-black/30 to-transparent",
          chromeFadeClass,
        )}
        aria-hidden="true"
      />
      <div
        className={cn(
          "pointer-events-none absolute inset-x-0 top-0 z-50 flex items-center justify-between gap-4 px-4 pt-4",
          chromeFadeClass,
        )}
        aria-hidden={state.chromeHidden || undefined}
        inert={state.chromeHidden || undefined}
      >
        <div className="pointer-events-auto flex min-w-0 items-center gap-2 rounded-full border border-white/15 bg-zinc-900/75 px-3 py-1.5 text-xs font-medium tabular-nums text-white/90 shadow-lg backdrop-blur-xl">
          <span>
            {imagesLength > 0 ? state.currentIndex + 1 : 0} / {imagesLength}
          </span>
          {activeTitle && (
            <span className="hidden max-w-48 truncate border-l border-white/20 pl-2 text-white/75 md:inline">
              {activeTitle}
            </span>
          )}
        </div>
        <div className="pointer-events-auto">
          <LightboxToolbar state={state} />
        </div>
        <button
          type="button"
          className="pointer-events-auto inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-zinc-900/75 text-white shadow-lg backdrop-blur-xl transition-[background-color,transform] hover:bg-white/20 active:scale-95 motion-reduce:transition-none motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          onClick={onClose}
          aria-label="Close lightbox"
        >
          <IconX className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
      {state.chromeHidden && (
        <button
          type="button"
          onClick={state.toggleChrome}
          aria-label="Show lightbox controls"
          className="absolute top-4 right-4 z-50 inline-flex h-9 items-center gap-2 rounded-full border border-white/15 bg-zinc-900/60 px-3 text-xs font-medium text-white/80 backdrop-blur-md transition-opacity hover:bg-zinc-900/90 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          <IconEye className="h-4 w-4" aria-hidden="true" />
          <span>Controls</span>
        </button>
      )}
      <LightboxSideArrows
        imagesLength={imagesLength}
        currentIndex={state.currentIndex}
        chromeHidden={state.chromeHidden}
        chromeFadeClass={chromeFadeClass}
        goToImage={state.goToImage}
      />
    </>
  );
}

type LightboxViewportProps = {
  containerRef: React.RefObject<HTMLDivElement | null>;
  imageRef: React.RefObject<HTMLImageElement | null>;
  images: { src: string; alt: string; title?: string }[];
  currentIndex: number;
  prefersReducedMotion: boolean;
  zoomPan: LightboxZoomPan;
  touch: ReturnType<typeof useLightboxTouch>;
  onBackdropClick: () => void;
};

function LightboxViewport({
  containerRef,
  imageRef,
  images,
  currentIndex,
  prefersReducedMotion,
  zoomPan,
  touch,
  onBackdropClick,
}: LightboxViewportProps) {
  const { zoom, isDragging } = zoomPan;
  const { swipeOffset } = touch;
  const swipeScale = Math.max(0.88, 1 - Math.abs(swipeOffset.y) / 1400);

  const handleBackdropClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (zoom === 1 && event.target === event.currentTarget) onBackdropClick();
  };

  return (
    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- This image surface provides drag, pinch, wheel-zoom, and swipe gestures; the enclosing dialog provides equivalent keyboard navigation and zoom controls.
    <div
      ref={containerRef}
      className={cn(
        "relative h-full w-full overflow-hidden touch-none",
        zoom > 1 ? "cursor-grab" : "cursor-zoom-in",
        isDragging && "cursor-grabbing",
      )}
      style={{
        opacity: Math.max(0.25, 1 - Math.abs(swipeOffset.y) / 450),
        transform: `translateY(${swipeOffset.y}px) scale(${swipeScale})`,
        transition:
          prefersReducedMotion || swipeOffset.y !== 0
            ? "none"
            : "opacity 0.25s ease, transform 0.25s cubic-bezier(0.22, 1, 0.36, 1)",
      }}
      onMouseDown={zoomPan.handleMouseDown}
      onMouseMove={zoomPan.handleMouseMove}
      onMouseUp={zoomPan.handleMouseUp}
      onMouseLeave={zoomPan.handleMouseUp}
      onDoubleClick={zoomPan.toggleZoom}
      onClick={handleBackdropClick}
      onTouchStart={touch.handleTouchStart}
      onTouchMove={touch.handleTouchMove}
      onTouchEnd={() => {
        const isTap = Math.hypot(swipeOffset.x, swipeOffset.y) < 10;
        touch.handleTouchEnd();

        if (isTap) zoomPan.handleDoubleTap();
      }}
    >
      <div
        className="flex h-full"
        style={{
          transform: `translateX(calc(${-currentIndex * 100}% + ${swipeOffset.x}px))`,
          transition:
            prefersReducedMotion || swipeOffset.x !== 0
              ? "none"
              : "transform 0.32s cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      >
        {withOccurrenceKeys(images, (image) =>
          JSON.stringify([image.src, image.alt]),
        ).map(({ item: image, key }, index) => (
          // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- Backdrop area outside the image closes the dialog on click; Escape closes via DialogPrimitive.
          <div
            key={key}
            className="flex h-full w-full shrink-0 items-center justify-center p-6 md:p-16"
            aria-hidden={index !== currentIndex}
            onClick={handleBackdropClick}
          >
            <img
              ref={index === currentIndex ? imageRef : undefined}
              src={image.src}
              alt={image.alt}
              className="max-h-[82vh] max-w-[88vw] rounded-lg object-contain shadow-2xl ring-1 ring-white/10 select-none"
              draggable={false}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

function handleLightboxThumbKeyDown(
  e: React.KeyboardEvent<HTMLButtonElement>,
  index: number,
  imagesLength: number,
  goToImage: (index: number) => void,
) {
  if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
  e.preventDefault();
  e.stopPropagation();

  const delta = e.key === "ArrowLeft" ? -1 : 1;

  const targetIndex = (index + delta + imagesLength) % imagesLength;

  goToImage(targetIndex);
  setTimeout(() => {
    const target = e.currentTarget.parentElement?.children[targetIndex];

    if (target instanceof HTMLElement) target.focus();
  }, 0);
}

function LightboxThumbnailStrip({
  images,
  currentIndex,
  prefersReducedMotion,
  goToImage,
}: {
  images: { src: string; alt: string; title?: string }[];
  currentIndex: number;
  prefersReducedMotion: boolean;
  goToImage: (index: number) => void;
}) {
  const stripRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const activeThumb = stripRef.current?.children[currentIndex];

    if (activeThumb instanceof HTMLElement) {
      activeThumb.scrollIntoView({
        behavior: prefersReducedMotion ? "auto" : "smooth",
        block: "nearest",
        inline: "center",
      });
    }
  }, [currentIndex, prefersReducedMotion]);

  if (images.length <= 1) return null;

  return (
    <div
      ref={stripRef}
      className="flex max-w-[82vw] items-center gap-2 overflow-x-auto rounded-2xl border border-white/15 bg-zinc-900/75 p-2 shadow-2xl backdrop-blur-xl scrollbar-none"
    >
      {withOccurrenceKeys(images, (image) =>
        JSON.stringify([image.src, image.alt]),
      ).map(({ item: image, key }, index) => (
        <button
          key={key}
          type="button"
          tabIndex={index === currentIndex ? 0 : -1}
          className={cn(
            "relative h-12 w-12 shrink-0 overflow-hidden rounded-lg border-2 transition-[border-color,transform,opacity] motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-900",
            index === currentIndex
              ? "scale-105 border-white opacity-100 shadow-md motion-reduce:scale-100"
              : "border-transparent opacity-50 hover:opacity-90",
          )}
          onClick={() => goToImage(index)}
          onKeyDown={(e) =>
            handleLightboxThumbKeyDown(e, index, images.length, goToImage)
          }
          aria-label={`View ${image.alt}`}
        >
          <img
            src={image.src}
            alt={image.alt}
            className="h-full w-full object-cover"
          />
        </button>
      ))}
    </div>
  );
}

function LightboxBottomDock({
  images,
  currentIndex,
  activeTitle,
  chromeHidden,
  prefersReducedMotion,
  goToImage,
}: {
  images: { src: string; alt: string; title?: string }[];
  currentIndex: number;
  activeTitle?: string;
  chromeHidden: boolean;
  prefersReducedMotion: boolean;
  goToImage: (index: number) => void;
}) {
  return (
    <>
      <div
        className={cn(
          "pointer-events-none absolute inset-x-0 bottom-0 z-40 h-32 bg-gradient-to-t from-black/80 via-black/35 to-transparent transition-opacity duration-200 motion-reduce:transition-none",
          chromeHidden && "opacity-0",
        )}
        aria-hidden="true"
      />
      <div
        className={cn(
          "absolute bottom-4 left-1/2 z-50 flex max-w-[90vw] -translate-x-1/2 flex-col items-center gap-2 transition-opacity duration-200 motion-reduce:transition-none",
          chromeHidden && "pointer-events-none opacity-0",
        )}
        aria-hidden={chromeHidden || undefined}
        inert={chromeHidden || undefined}
      >
        {activeTitle && (
          <p className="max-w-md truncate rounded-full border border-white/10 bg-zinc-900/75 px-4 py-1 text-xs font-medium text-white/95 shadow-lg backdrop-blur-xl">
            {activeTitle}
          </p>
        )}
        <LightboxThumbnailStrip
          images={images}
          currentIndex={currentIndex}
          prefersReducedMotion={prefersReducedMotion}
          goToImage={goToImage}
        />
      </div>
    </>
  );
}

function LightboxKeyboardHelp({ onClose }: { onClose: () => void }) {
  return (
    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- Backdrop click dismisses shortcuts help; Escape is handled on the parent DialogPopup.
    <div
      className="absolute inset-0 z-60 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-2xl border border-white/15 bg-zinc-900/95 p-6 text-white shadow-2xl backdrop-blur-xl">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-base font-semibold tracking-tight">
            Keyboard Shortcuts
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close keyboard shortcuts"
            className={LIGHTBOX_CHROME_BUTTON_CLASS}
          >
            <IconX className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <div className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2 sm:gap-x-6">
          {LIGHTBOX_SHORTCUTS.map(([keyLabel, description]) => (
            <div
              key={keyLabel}
              className="flex items-center justify-between gap-2 rounded-lg bg-white/5 px-3 py-1.5"
            >
              <span className="text-xs text-white/75">{description}</span>
              <kbd className="shrink-0 rounded border border-white/15 bg-zinc-800 px-2 py-0.5 font-mono text-xs text-white">
                {keyLabel}
              </kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function resolveCarouselSetupProps(inputProps: CarouselProps) {
  const resolvedProps = resolveComponentDefaults(inputProps, {
    variant: "default",
    orientation: "horizontal",
    loop: false,
    align: "start",
    autoplay: false,
    autoplayInterval: 5000,
    pauseOnHover: true,
    pauseOnFocus: true,
  });

  // SAFETY: These are the props consumed by Carousel setup rather than the root element.
  const props = omitComponentProps(resolvedProps, [
    "className",
    "variant",
    "orientation",
    "loop",
    "align",
    "autoplay",
    "autoplayInterval",
    "pauseOnHover",
    "pauseOnFocus",
    "onSlideChange",
    "onAutoplayChange",
    "onInit",
    "onResize",
    "onSettle",
    "onCarouselScroll",
    "setApi",
    "children",
  ] as const);

  return { resolvedProps, props };
}

function useCarouselEngine({
  orientation,
  loop,
  align,
  autoplay,
  autoplayInterval,
  pauseOnHover,
  pauseOnFocus,
  prefersReducedMotion,
}: {
  orientation: "horizontal" | "vertical";
  loop: boolean;
  align: "start" | "center" | "end";
  autoplay: boolean;
  autoplayInterval: number;
  pauseOnHover: boolean;
  pauseOnFocus: boolean;
  prefersReducedMotion: boolean;
}) {
  // Stable plugin identity preserves the Embla scroll position across renders.
  const autoplayPlugin = React.useMemo(
    () =>
      Autoplay({
        playOnInit: autoplay && !prefersReducedMotion,
        delay: autoplayInterval,
        stopOnInteraction: false,
        stopOnMouseEnter: pauseOnHover,
        stopOnFocusIn: pauseOnFocus,
      }),
    [
      autoplay,
      autoplayInterval,
      pauseOnHover,
      pauseOnFocus,
      prefersReducedMotion,
    ],
  );

  const [emblaRef, emblaApi] = useEmblaCarousel(
    {
      loop,
      align,
      axis: orientation === "horizontal" ? "x" : "y",
      duration: prefersReducedMotion ? 0 : 25,
    },
    [autoplayPlugin],
  );

  const navigation = useCarouselNavigation(emblaApi);

  return { autoplayPlugin, emblaRef, emblaApi, ...navigation };
}

function useCarouselAutoplayVisibility({
  emblaApi,
  autoplayPlugin,
  autoplay,
  isAutoPlaying,
  prefersReducedMotion,
}: {
  emblaApi: EmblaCarouselType | undefined;
  autoplayPlugin: ReturnType<typeof useCarouselEngine>["autoplayPlugin"];
  autoplay: boolean;
  isAutoPlaying: boolean;
  prefersReducedMotion: boolean;
}) {
  const wasPlayingRef = React.useRef(false);

  React.useEffect(() => {
    const handleVisibility = () => {
      if (!emblaApi || !autoplay || prefersReducedMotion) return;

      if (document.hidden) {
        wasPlayingRef.current = isAutoPlaying;
        autoplayPlugin.stop();
      } else if (wasPlayingRef.current) {
        wasPlayingRef.current = false;
        autoplayPlugin.play();
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);

    return () =>
      document.removeEventListener("visibilitychange", handleVisibility);
  }, [emblaApi, autoplayPlugin, autoplay, isAutoPlaying, prefersReducedMotion]);
}

function useCarouselAutoplay({
  autoplay,
  pauseOnHover,
  onAutoplayChange,
  prefersReducedMotion,
  autoplayPlugin,
  emblaApi,
}: {
  autoplay: boolean;
  pauseOnHover: boolean;
  onAutoplayChange?: (isPlaying: boolean) => void;
  prefersReducedMotion: boolean;
  autoplayPlugin: ReturnType<typeof useCarouselEngine>["autoplayPlugin"];
  emblaApi: EmblaCarouselType | undefined;
}) {
  const [isAutoPlaying, setIsAutoPlaying] = React.useState(autoplay);
  const pausedByHoverRef = React.useRef(false);

  // Mirror the plugin's play state into React so CarouselAutoplayButton and
  // consumers stay in sync regardless of what stopped/started autoplay
  // (hover, focus loss, toggle, reduced motion). Plugin events are exposed
  // on the embla API, not the plugin object.
  React.useEffect(() => {
    if (!emblaApi) return;

    const onPlay = () => {
      setIsAutoPlaying(true);
      onAutoplayChange?.(true);
    };

    const onStop = () => {
      setIsAutoPlaying(false);
      onAutoplayChange?.(false);
    };

    emblaApi.on("autoplay:play", onPlay).on("autoplay:stop", onStop);

    return () => {
      emblaApi.off("autoplay:play", onPlay).off("autoplay:stop", onStop);
    };
  }, [emblaApi, onAutoplayChange]);

  // Prop/reduced-motion changes drive the plugin; user toggles go through
  // toggleAutoplay (plugin events update isAutoPlaying). isAutoPlaying is
  // deliberately not read here so this effect never fights the user.
  // Guard on emblaApi: plugin methods throw before init.
  React.useEffect(() => {
    if (!emblaApi) return;

    if (prefersReducedMotion || !autoplay) autoplayPlugin.stop();
    else autoplayPlugin.play();
  }, [emblaApi, autoplayPlugin, autoplay, prefersReducedMotion]);

  useCarouselAutoplayVisibility({
    emblaApi,
    autoplayPlugin,
    autoplay,
    isAutoPlaying,
    prefersReducedMotion,
  });

  const handleMouseEnter = React.useCallback(() => {
    if (!emblaApi || !pauseOnHover || !isAutoPlaying) return;
    pausedByHoverRef.current = true;
    autoplayPlugin.stop();
  }, [emblaApi, pauseOnHover, isAutoPlaying, autoplayPlugin]);

  const handleMouseLeave = React.useCallback(() => {
    const canResume =
      emblaApi &&
      pauseOnHover &&
      autoplay &&
      !prefersReducedMotion &&
      pausedByHoverRef.current;

    if (!canResume) return;

    pausedByHoverRef.current = false;
    autoplayPlugin.play();
  }, [emblaApi, pauseOnHover, autoplay, autoplayPlugin, prefersReducedMotion]);

  const toggleAutoplay = React.useCallback(() => {
    if (!emblaApi) return;

    pausedByHoverRef.current = false;

    const next = !isAutoPlaying && !prefersReducedMotion;

    if (next) autoplayPlugin.play();
    else autoplayPlugin.stop();

    setIsAutoPlaying(next);
    onAutoplayChange?.(next);
  }, [
    emblaApi,
    isAutoPlaying,
    autoplayPlugin,
    onAutoplayChange,
    prefersReducedMotion,
  ]);

  return { isAutoPlaying, handleMouseEnter, handleMouseLeave, toggleAutoplay };
}

function useCarouselEvents(
  emblaApi: EmblaCarouselType | undefined,
  liveRegionRef: React.RefObject<HTMLDivElement | null>,
  {
    onSlideChange,
    onInit,
    onResize,
    onSettle,
    onCarouselScroll,
    setApi,
  }: Pick<
    CarouselProps,
    | "onSlideChange"
    | "onInit"
    | "onResize"
    | "onSettle"
    | "onCarouselScroll"
    | "setApi"
  >,
) {
  React.useEffect(() => {
    if (!emblaApi) return;

    const onSelect = () => {
      const index = emblaApi.selectedScrollSnap();
      onSlideChange?.(index);

      if (liveRegionRef.current) {
        liveRegionRef.current.textContent = `Slide ${index + 1} of ${emblaApi.scrollSnapList().length}`;
      }
    };

    // canScroll flags are width-dependent: after a resize/reInit (e.g.
    // carousel becomes visible in a formerly zero-width tab) the buttons
    // would stay disabled until the next manual scroll otherwise.
    const onResizeHandler = () => {
      onResize?.();
    };

    // Fast drags can settle out-of-order with select; re-sync edge flags
    // so prev/next never go stale mid-gesture.
    const onSettleHandler = () => {
      onSettle?.();
    };

    const onScrollHandler = () => {
      onCarouselScroll?.(emblaApi.scrollProgress());
    };

    emblaApi.on("select", onSelect);
    emblaApi.on("reInit", onResizeHandler);
    emblaApi.on("settle", onSettleHandler);
    emblaApi.on("scroll", onScrollHandler);

    onInit?.(emblaApi);
    setApi?.(emblaApi);

    return () => {
      emblaApi.off("select", onSelect);
      emblaApi.off("reInit", onResizeHandler);
      emblaApi.off("settle", onSettleHandler);
      emblaApi.off("scroll", onScrollHandler);
    };
  }, [
    emblaApi,
    onSlideChange,
    onInit,
    onResize,
    onSettle,
    onCarouselScroll,
    setApi,
    liveRegionRef,
  ]);
}

function useCarouselPressFeedback(
  containerRef: React.RefObject<HTMLDivElement | null>,
  emblaApi: EmblaCarouselType | undefined,
  prefersReducedMotion: boolean,
) {
  const [isDragging, setIsDragging] = React.useState(false);
  const dragAnimationRef = React.useRef<gsap.core.Tween | null>(null);

  useGSAP(
    () => {
      if (!emblaApi || prefersReducedMotion) return;

      // Press feedback targets the VIEWPORT wrapper, never the translated
      // container: both GSAP and embla write `transform`, so a tween tail
      // from a press could overwrite embla's momentum/snap position and
      // freeze the carousel half-way between slides.
      const container = containerRef.current;

      if (!container) return;

      const viewportNode = emblaApi.rootNode();

      const handlePointerDown = (event: PointerEvent) => {
        if (event.button !== 0) return;

        setIsDragging(true);

        if (dragAnimationRef.current) dragAnimationRef.current.kill();
        dragAnimationRef.current = gsap.to(viewportNode, {
          scale: 0.98,
          opacity: 0.9,
          duration: 0.2,
          ease: "power2.out",
        });
      };

      const handlePointerUp = () => {
        setIsDragging(false);

        if (dragAnimationRef.current) {
          dragAnimationRef.current.kill();
          dragAnimationRef.current = gsap.to(viewportNode, {
            scale: 1,
            opacity: 1,
            duration: 0.3,
            ease: "back.out(1.7)",
            clearProps: "scale,opacity",
          });
        }
      };

      container.addEventListener("pointerdown", handlePointerDown);
      window.addEventListener("pointerup", handlePointerUp);
      window.addEventListener("pointercancel", handlePointerUp);

      return () => {
        container.removeEventListener("pointerdown", handlePointerDown);
        window.removeEventListener("pointerup", handlePointerUp);
        window.removeEventListener("pointercancel", handlePointerUp);
      };
    },
    { scope: containerRef, dependencies: [emblaApi, prefersReducedMotion] },
  );

  return isDragging;
}

function useCarouselControls(
  emblaApi: EmblaCarouselType | undefined,
  orientation: CarouselProps["orientation"],
) {
  const scrollPrev = React.useCallback(
    () => emblaApi?.scrollPrev(),
    [emblaApi],
  );

  const scrollNext = React.useCallback(
    () => emblaApi?.scrollNext(),
    [emblaApi],
  );

  const scrollTo = React.useCallback(
    (index: number) => emblaApi?.scrollTo(index),
    [emblaApi],
  );

  const handleKeyDown = React.useCallback(
    (e: React.KeyboardEvent) => {
      if (!emblaApi) return;

      const isHorizontal = orientation === "horizontal";
      const prevKey = isHorizontal ? "ArrowLeft" : "ArrowUp";
      const nextKey = isHorizontal ? "ArrowRight" : "ArrowDown";

      switch (e.key) {
        case prevKey:
          e.preventDefault();
          emblaApi.scrollPrev();
          break;
        case nextKey:
          e.preventDefault();
          emblaApi.scrollNext();
          break;
        case "Home":
          e.preventDefault();
          emblaApi.scrollTo(0);
          break;
        case "End":
          e.preventDefault();
          emblaApi.scrollTo(emblaApi.scrollSnapList().length - 1);
          break;
      }
    },
    [emblaApi, orientation],
  );

  return { scrollPrev, scrollNext, scrollTo, handleKeyDown };
}

function useCarouselState(inputProps: CarouselProps) {
  const { resolvedProps, props } = resolveCarouselSetupProps(inputProps);

  const {
    className,
    variant,
    orientation,
    loop,
    align,
    autoplay,
    autoplayInterval,
    pauseOnHover,
    pauseOnFocus,
    onAutoplayChange,
    setApi,
    children,
  } = resolvedProps;

  const carouselId = useId();
  const prefersReducedMotion = useReducedMotion();
  const containerRef = React.useRef<HTMLDivElement>(null);
  const liveRegionRef = React.useRef<HTMLDivElement>(null);

  const engine = useCarouselEngine({
    orientation: orientation ?? "horizontal",
    loop,
    align,
    autoplay,
    autoplayInterval,
    pauseOnHover,
    pauseOnFocus,
    prefersReducedMotion,
  });

  const autoplayState = useCarouselAutoplay({
    autoplay,
    pauseOnHover,
    onAutoplayChange,
    prefersReducedMotion,
    autoplayPlugin: engine.autoplayPlugin,
    emblaApi: engine.emblaApi,
  });

  useCarouselEvents(engine.emblaApi, liveRegionRef, resolvedProps);

  const isDragging = useCarouselPressFeedback(
    containerRef,
    engine.emblaApi,
    prefersReducedMotion,
  );

  const { scrollPrev, scrollNext, scrollTo, handleKeyDown } =
    useCarouselControls(engine.emblaApi, orientation);

  const contextValue: CarouselContextValue = {
    emblaApi: engine.emblaApi,
    emblaRef: engine.emblaRef,
    carouselId,
    scrollPrev,
    scrollNext,
    scrollTo,
    canScrollPrev: engine.canScrollPrev,
    canScrollNext: engine.canScrollNext,
    selectedIndex: engine.selectedIndex,
    slideCount: engine.slideCount,
    orientation: orientation ?? "horizontal",
    variant,
    prefersReducedMotion,
    isAutoPlaying: autoplayState.isAutoPlaying,
    isDragging,
    toggleAutoplay: autoplayState.toggleAutoplay,
    setApi,
  };

  return {
    className,
    variant,
    orientation,
    children,
    props,
    containerRef,
    liveRegionRef,
    handleMouseEnter: autoplayState.handleMouseEnter,
    handleMouseLeave: autoplayState.handleMouseLeave,
    handleKeyDown,
    contextValue,
  };
}

function splitCarouselChildren(children: React.ReactNode) {
  const childArray = React.Children.toArray(children);

  // SAFETY: isValidElement is checked above, so the node is a
  // React element and its props can be inspected.
  const isContentNode = (node: React.ReactNode): boolean => {
    if (!React.isValidElement(node)) return false;

    if (node.type === CarouselContent) return true;

    // SAFETY: isValidElement returned true for this node, so it is
    // a React element whose props are safe to inspect.
    const nodeChildren = (
      node as React.ReactElement<{ children?: React.ReactNode }>
    ).props.children;

    let found = false;
    React.Children.forEach(nodeChildren, (child) => {
      if (!found && isContentNode(child)) {
        found = true;
      }
    });

    return found;
  };

  const main = childArray.find(isContentNode);

  const overlayNav = childArray.filter(
    (child) =>
      React.isValidElement(child) &&
      (child.type === CarouselPrevious || child.type === CarouselNext),
  );

  const rest = childArray.filter(
    (child) => child !== main && !overlayNav.includes(child),
  );

  return { main, overlayNav, rest };
}

function useResetCarouselLightboxSession({
  open,
  initialIndex,
  setCurrentIndex,
  zoomPan,
  setSwipeOffset,
  chrome,
}: {
  open: boolean | undefined;
  initialIndex: number;
  setCurrentIndex: React.Dispatch<React.SetStateAction<number>>;
  zoomPan: LightboxZoomPan;
  setSwipeOffset: React.Dispatch<
    React.SetStateAction<{ x: number; y: number }>
  >;
  chrome: ReturnType<typeof useLightboxChromeState>;
}) {
  const [previousSession, setPreviousSession] = React.useState({
    open,
    initialIndex,
  });

  if (
    open === previousSession.open &&
    Object.is(initialIndex, previousSession.initialIndex)
  )
    return;
  setPreviousSession({ open, initialIndex });

  if (!open) {
    chrome.setIsSlideshowPlaying(false);
    chrome.setShowKeyboardHelp(false);

    return;
  }

  setCurrentIndex(initialIndex);
  zoomPan.setZoom(1);
  zoomPan.setRotation(0);
  zoomPan.setPosition({ x: 0, y: 0 });
  setSwipeOffset({ x: 0, y: 0 });
  chrome.setIsSlideshowPlaying(false);
  chrome.setChromeHidden(false);
  chrome.setShowKeyboardHelp(false);
}

function useLightboxWheelZoom(
  containerRef: React.RefObject<HTMLDivElement | null>,
  setZoom: React.Dispatch<React.SetStateAction<number>>,
  setPosition: React.Dispatch<React.SetStateAction<{ x: number; y: number }>>,
) {
  React.useEffect(() => {
    const container = containerRef.current;

    if (!container) return;

    const onWheel = (event: WheelEvent) => {
      if (event.deltaY === 0) return;

      event.preventDefault();
      const step = event.deltaY < 0 ? 0.25 : -0.25;

      setZoom((prev) => {
        const next = Math.min(4, Math.max(1, Number((prev + step).toFixed(2))));

        if (next === 1) setPosition({ x: 0, y: 0 });

        return next;
      });
    };

    container.addEventListener("wheel", onWheel, { passive: false });

    return () => container.removeEventListener("wheel", onWheel);
  }, [containerRef, setZoom, setPosition]);
}

function useLightboxTransformTween({
  imageRef,
  zoom,
  rotation,
  position,
  isDragging,
  prefersReducedMotion,
}: {
  imageRef: React.RefObject<HTMLImageElement | null>;
  zoom: number;
  rotation: number;
  position: { x: number; y: number };
  isDragging: boolean;
  prefersReducedMotion: boolean;
}) {
  useGSAP(
    () => {
      if (!imageRef.current) return;

      gsap.to(imageRef.current, {
        scale: zoom,
        rotation,
        x: position.x,
        y: position.y,
        duration: isDragging || prefersReducedMotion ? 0 : 0.28,
        ease: "power2.out",
        overwrite: true,
      });
    },
    {
      dependencies: [
        zoom,
        rotation,
        position.x,
        position.y,
        isDragging,
        prefersReducedMotion,
      ],
    },
  );
}

function useLightboxZoomAndPan({
  imageRef,
  containerRef,
  prefersReducedMotion,
}: {
  imageRef: React.RefObject<HTMLImageElement | null>;
  containerRef: React.RefObject<HTMLDivElement | null>;
  prefersReducedMotion: boolean;
}) {
  const [zoom, setZoom] = React.useState(1);
  const [rotation, setRotation] = React.useState(0);
  const [position, setPosition] = React.useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = React.useState(false);
  const dragStartRef = React.useRef({ x: 0, y: 0 });
  const lastTapRef = React.useRef<number>(0);

  const resetTransform = React.useCallback(() => {
    setZoom(1);
    setRotation(0);
    setPosition({ x: 0, y: 0 });
  }, []);

  const rotateClockwise = React.useCallback(() => {
    setRotation((prev) => prev + 90);
  }, []);

  const toggleZoom = React.useCallback(() => {
    setZoom((prev) => {
      if (prev > 1) setPosition({ x: 0, y: 0 });

      return prev > 1 ? 1 : 2.25;
    });
  }, []);

  const handleDoubleTap = React.useCallback(() => {
    const now = Date.now();

    if (now - lastTapRef.current < 300) toggleZoom();

    lastTapRef.current = now;
  }, [toggleZoom]);

  const handleMouseDown = (e: React.MouseEvent) => {
    if (zoom > 1 && e.button === 0) {
      setIsDragging(true);
      dragStartRef.current = {
        x: e.clientX - position.x,
        y: e.clientY - position.y,
      };
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isDragging && zoom > 1) {
      setPosition({
        x: e.clientX - dragStartRef.current.x,
        y: e.clientY - dragStartRef.current.y,
      });
    }
  };

  const handleMouseUp = () => setIsDragging(false);

  useLightboxWheelZoom(containerRef, setZoom, setPosition);
  useLightboxTransformTween({
    imageRef,
    zoom,
    rotation,
    position,
    isDragging,
    prefersReducedMotion,
  });

  return {
    zoom,
    setZoom,
    rotation,
    setRotation,
    position,
    setPosition,
    isDragging,
    resetTransform,
    rotateClockwise,
    toggleZoom,
    handleDoubleTap,
    handleMouseDown,
    handleMouseMove,
    handleMouseUp,
  };
}

function resolveLightboxTouchSwipe(
  swipeOffset: { x: number; y: number },
  deltaTime: number,
): "close" | "prev" | "next" | null {
  const deltaX = swipeOffset.x;
  const deltaY = swipeOffset.y;
  const safeDeltaTime = Math.max(1, deltaTime);
  const velocityX = Math.abs(deltaX) / safeDeltaTime;
  const velocityY = Math.abs(deltaY) / safeDeltaTime;
  const SWIPE_THRESHOLD = 100;
  const VELOCITY_THRESHOLD = 0.5;

  if (
    (Math.abs(deltaY) > SWIPE_THRESHOLD || velocityY > VELOCITY_THRESHOLD) &&
    Math.abs(deltaY) > Math.abs(deltaX)
  ) {
    return "close";
  }

  if (Math.abs(deltaX) > SWIPE_THRESHOLD || velocityX > VELOCITY_THRESHOLD) {
    return deltaX > 0 ? "prev" : "next";
  }

  return null;
}

type LightboxTouchPoint = {
  x: number;
  y: number;
  time: number;
};

type LightboxTouchOptions = {
  zoom: number;
  position: { x: number; y: number };
  currentIndex: number;
  setZoom: React.Dispatch<React.SetStateAction<number>>;
  setPosition: React.Dispatch<React.SetStateAction<{ x: number; y: number }>>;
  goToImage: (index: number) => void;
  onOpenChange: (open: boolean) => void;
};

function applyLightboxTouchMove(
  e: React.TouchEvent,
  {
    zoom,
    position,
    setZoom,
    setPosition,
    setSwipeOffset,
    touchStartRef,
    initialPinchDistanceRef,
    initialZoomRef,
  }: {
    zoom: number;
    position: { x: number; y: number };
    setZoom: React.Dispatch<React.SetStateAction<number>>;
    setPosition: React.Dispatch<React.SetStateAction<{ x: number; y: number }>>;
    setSwipeOffset: React.Dispatch<
      React.SetStateAction<{ x: number; y: number }>
    >;
    touchStartRef: React.RefObject<LightboxTouchPoint | null>;
    initialPinchDistanceRef: React.RefObject<number | null>;
    initialZoomRef: React.RefObject<number>;
  },
) {
  const initialPinchDistance = initialPinchDistanceRef.current;

  if (e.touches.length === 1 && touchStartRef.current && zoom === 1) {
    setSwipeOffset({
      x: e.touches[0].clientX - touchStartRef.current.x,
      y: e.touches[0].clientY - touchStartRef.current.y,
    });
  } else if (e.touches.length === 2 && Number(initialPinchDistance) > 0) {
    const distance = Math.hypot(
      e.touches[0].clientX - e.touches[1].clientX,
      e.touches[0].clientY - e.touches[1].clientY,
    );

    const newZoom = Math.min(
      Math.max(
        initialZoomRef.current * (distance / Number(initialPinchDistance)),
        1,
      ),
      4,
    );

    setZoom(newZoom);

    if (newZoom === 1) setPosition({ x: 0, y: 0 });
  } else if (e.touches.length === 1 && zoom > 1 && touchStartRef.current) {
    setPosition({
      x: e.touches[0].clientX - touchStartRef.current.x + position.x,
      y: e.touches[0].clientY - touchStartRef.current.y + position.y,
    });
    touchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
      time: Date.now(),
    };
  }
}

function useLightboxTouch({
  zoom,
  position,
  currentIndex,
  setZoom,
  setPosition,
  goToImage,
  onOpenChange,
}: LightboxTouchOptions) {
  const [swipeOffset, setSwipeOffset] = React.useState({ x: 0, y: 0 });

  const touchStartRef = React.useRef<LightboxTouchPoint | null>(null);

  const initialPinchDistanceRef = React.useRef<number | null>(null);
  const initialZoomRef = React.useRef<number>(1);

  const handleTouchStart = React.useCallback(
    (e: React.TouchEvent) => {
      if (e.touches.length === 1) {
        touchStartRef.current = {
          x: e.touches[0].clientX,
          y: e.touches[0].clientY,
          time: Date.now(),
        };
      } else if (e.touches.length === 2) {
        initialPinchDistanceRef.current = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY,
        );
        initialZoomRef.current = zoom;
      }
    },
    [zoom],
  );

  const handleTouchMove = React.useCallback(
    (e: React.TouchEvent) => {
      applyLightboxTouchMove(e, {
        zoom,
        position,
        setZoom,
        setPosition,
        setSwipeOffset,
        touchStartRef,
        initialPinchDistanceRef,
        initialZoomRef,
      });
    },
    [zoom, position, setPosition, setZoom],
  );

  const handleTouchEnd = React.useCallback(() => {
    if (touchStartRef.current && zoom === 1) {
      const action = resolveLightboxTouchSwipe(
        swipeOffset,
        Date.now() - touchStartRef.current.time,
      );

      if (action === "close") onOpenChange(false);
      else if (action === "prev") goToImage(currentIndex - 1);
      else if (action === "next") goToImage(currentIndex + 1);
    }

    setSwipeOffset({ x: 0, y: 0 });
    touchStartRef.current = null;
    initialPinchDistanceRef.current = null;
  }, [zoom, swipeOffset, onOpenChange, goToImage, currentIndex]);

  return {
    swipeOffset,
    setSwipeOffset,
    handleTouchStart,
    handleTouchMove,
    handleTouchEnd,
  };
}

type LightboxActionsOptions = {
  images: { src: string; alt: string; title?: string }[];
  currentIndex: number;
  goToImage: (index: number) => void;
  zoomPan: LightboxZoomPan;
  chrome: ReturnType<typeof useLightboxChromeState>;
};

async function shareLightboxImage(image: {
  src: string;
  alt: string;
  title?: string;
}): Promise<boolean> {
  if (navigator.share) {
    try {
      await navigator.share({
        title: image.title || image.alt,
        url: image.src,
      });
    } catch {
      /* empty */
    }

    return false;
  }

  if (typeof navigator !== "undefined" && navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(image.src);

      return true;
    } catch {
      /* empty */
    }
  }

  return false;
}

function handleLightboxShortcutKey(
  e: React.KeyboardEvent,
  options: Omit<LightboxActionsOptions, "images">,
) {
  const key = e.key.toLowerCase();
  const { zoomPan, chrome } = options;

  if (e.key === "Escape" && chrome.showKeyboardHelp) {
    e.preventDefault();
    e.stopPropagation();
    chrome.setShowKeyboardHelp(false);

    return;
  }

  if (
    key.length === 1 &&
    e.target instanceof Element &&
    e.target.closest("button, a, input, textarea, select, [role='button']")
  ) {
    return;
  }

  const keyActions = new Map<string, () => void>([
    ["arrowleft", () => options.goToImage(options.currentIndex - 1)],
    ["arrowright", () => options.goToImage(options.currentIndex + 1)],
    ["+", () => zoomPan.setZoom((prev) => Math.min(prev + 0.5, 4))],
    ["=", () => zoomPan.setZoom((prev) => Math.min(prev + 0.5, 4))],
    [
      "-",
      () =>
        zoomPan.setZoom((prev) => {
          const next = Math.max(prev - 0.5, 1);

          if (next === 1) zoomPan.setPosition({ x: 0, y: 0 });

          return next;
        }),
    ],
    ["0", zoomPan.resetTransform],
    ["r", zoomPan.rotateClockwise],
    ["f", chrome.toggleFullscreen],
    ["h", chrome.toggleChrome],
    [" ", chrome.toggleSlideshow],
    ["?", () => chrome.setShowKeyboardHelp((prev) => !prev)],
  ]);

  const action = keyActions.get(key);

  if (!action) return;

  e.preventDefault();
  action();
}

function useLightboxActions(options: LightboxActionsOptions) {
  const { images, currentIndex } = options;
  const [copied, setCopied] = React.useState(false);
  const copyTimerRef = React.useRef<number | undefined>(undefined);

  React.useEffect(
    () => () => {
      window.clearTimeout(copyTimerRef.current);
    },
    [],
  );

  const handleKeyDown = React.useCallback(
    (e: React.KeyboardEvent) => handleLightboxShortcutKey(e, options),
    [options],
  );

  const handleDownload = async () => {
    const image = images[currentIndex];

    if (!image) return;

    try {
      const response = await fetch(image.src);
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = image.alt || `image-${currentIndex + 1}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      window.open(image.src, "_blank");
    }
  };

  const handleShare = async () => {
    const image = images[currentIndex];

    if (!image) return;

    const didCopy = await shareLightboxImage(image);

    if (didCopy) {
      setCopied(true);
      window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 1800);
    }
  };

  return { copied, handleKeyDown, handleDownload, handleShare };
}
