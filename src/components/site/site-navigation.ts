import type { ComponentType } from "react";
import {
  IconAdjustmentsHorizontal,
  IconAlertCircle,
  IconAlertTriangle,
  IconBadge,
  IconBell,
  IconBinaryTree2,
  IconBook2,
  IconBox,
  IconBoxMultiple,
  IconCalendar,
  IconCamera,
  IconChartBar,
  IconChevronDown,
  IconChevronLeft,
  IconCircleDot,
  IconClick,
  IconClipboardList,
  IconClock,
  IconCode,
  IconColorPicker,
  IconDownload,
  IconFocus2,
  IconFolder,
  IconForms,
  IconHistory,
  IconHome,
  IconInbox,
  IconInputCheck,
  IconKeyboard,
  IconLayoutBoardSplit,
  IconLayoutCards,
  IconLayoutColumns,
  IconLayoutKanban,
  IconLayoutList,
  IconLayoutSidebar,
  IconList,
  IconLoader,
  IconLoader2,
  IconMagnet,
  IconMenu,
  IconMenu2,
  IconMessageCircle,
  IconNavigation,
  IconNumbers,
  IconPalette,
  IconPhoto,
  IconPlayerPlay,
  IconPointer,
  IconRectangle,
  IconRoute,
  IconRuler2,
  IconSelector,
  IconSeparator,
  IconSpace,
  IconSparkles,
  IconSpeakerphone,
  IconSquare,
  IconSquareCheck,
  IconTable,
  IconTag,
  IconTerminal2,
  IconTextCaption,
  IconTimeline,
  IconToggleLeft,
  IconToggleRight,
  IconTooltip,
  IconTypography,
  IconUpload,
  IconUser,
} from "@tabler/icons-react";
import {
  SITE_CATALOG,
  type SiteCatalogEntry,
  type SiteRouteSection,
} from "@/components/site/site-catalog-data";

export type NavIconComponent = ComponentType<{ className?: string }>;

export interface SiteNavigationItem {
  readonly to: string;
  readonly label: string;
  readonly icon: NavIconComponent;
  readonly section: SiteRouteSection;
}

const ROUTE_ICONS = {
  "/": IconSparkles,
  "/overview": IconHome,
  "/ui-preview": IconRuler2,
  "/docs/introduction": IconBook2,
  "/docs/installation": IconDownload,
  "/docs/theming": IconPalette,
  "/docs/transitions": IconSparkles,
  "/docs/cli": IconTerminal2,
  "/docs/typeset": IconTypography,
  "/docs/form": IconForms,
  "/docs/changelog": IconHistory,
  "/components/box": IconSquare,
  "/components/center": IconFocus2,
  "/components/container": IconBox,
  "/components/flex": IconLayoutColumns,
  "/components/grid": IconTable,
  "/components/spacer": IconSpace,
  "/components/stack": IconLayoutList,
  "/components/scroll-area": IconChevronDown,
  "/components/layout-utilities": IconBoxMultiple,
  "/components/accordion": IconList,
  "/components/alert": IconAlertTriangle,
  "/components/alert-dialog": IconAlertCircle,
  "/components/announcement-bar": IconSpeakerphone,
  "/components/aspect-ratio": IconRectangle,
  "/components/avatar": IconUser,
  "/components/badge": IconBadge,
  "/components/button": IconClick,
  "/components/button-group": IconLayoutColumns,
  "/components/breadcrumb": IconNavigation,
  "/components/calendar": IconCalendar,
  "/components/card": IconLayoutCards,
  "/components/camera": IconCamera,
  "/components/carousel": IconLayoutBoardSplit,
  "/components/chart": IconChartBar,
  "/components/checkbox": IconSquareCheck,
  "/components/collapsible": IconChevronLeft,
  "/components/code-block": IconCode,
  "/components/color-usage": IconPalette,
  "/components/color-picker": IconColorPicker,
  "/components/command": IconMenu,
  "/components/context-menu": IconMenu2,
  "/components/data-table": IconLayoutList,
  "/components/date-picker": IconCalendar,
  "/components/dialog": IconBox,
  "/components/drawer": IconLayoutSidebar,
  "/components/dropdown-menu": IconMenu2,
  "/components/empty": IconInbox,
  "/components/field": IconInputCheck,
  "/components/file-upload": IconUpload,
  "/components/hover-card": IconPointer,
  "/components/image": IconPhoto,
  "/components/input": IconForms,
  "/components/input-group": IconLayoutList,
  "/components/kanban": IconLayoutKanban,
  "/components/kbd": IconKeyboard,
  "/components/label": IconTag,
  "/components/menubar": IconMenu,
  "/components/modal": IconBox,
  "/components/navigation-menu": IconNavigation,
  "/components/pagination": IconNumbers,
  "/components/popover": IconMessageCircle,
  "/components/progress": IconLoader,
  "/components/progress-indicator": IconNumbers,
  "/components/radio-group": IconCircleDot,
  "/components/resizable": IconLayoutBoardSplit,
  "/components/route-loading": IconRoute,
  "/components/route-transition": IconRoute,
  "/components/select": IconSelector,
  "/components/separator": IconSeparator,
  "/components/sheet": IconLayoutSidebar,
  "/components/skeleton": IconBoxMultiple,
  "/components/slider": IconAdjustmentsHorizontal,
  "/components/sidebar": IconLayoutSidebar,
  "/components/spinner": IconLoader2,
  "/components/split-view": IconLayoutColumns,
  "/components/spotlight": IconMagnet,
  "/components/stepper": IconClipboardList,
  "/components/stats-card": IconChartBar,
  "/components/switch": IconToggleLeft,
  "/components/table": IconTable,
  "/components/tabs": IconFolder,
  "/components/textarea": IconTextCaption,
  "/components/theme-provider": IconPalette,
  "/components/timeline": IconTimeline,
  "/components/time-picker": IconClock,
  "/components/toast": IconBell,
  "/components/toggle": IconToggleLeft,
  "/components/toggle-group": IconToggleRight,
  "/components/tooltip": IconTooltip,
  "/components/tree-view": IconBinaryTree2,
  "/components/typography": IconTypography,
  "/components/video-player": IconPlayerPlay,
} satisfies Record<string, NavIconComponent>;

function iconForRoute(to: string): NavIconComponent {
  if (Object.hasOwn(ROUTE_ICONS, to)) {
    // SAFETY: Object.hasOwn above guarantees `to` is a key of ROUTE_ICONS.
    return ROUTE_ICONS[to as keyof typeof ROUTE_ICONS];
  }

  return IconBox;
}

function toNavigationItems(
  section: SiteRouteSection,
): readonly SiteNavigationItem[] {
  return SITE_CATALOG.flatMap((entry: SiteCatalogEntry) =>
    entry.section === section
      ? [
          {
            to: entry.to,
            label: entry.label,
            icon: iconForRoute(entry.to),
            section: entry.section,
          },
        ]
      : [],
  );
}

export const primaryNavigation = toNavigationItems("primary");

export const docsNavigation = toNavigationItems("docs");

export const layoutNavigation = toNavigationItems("layout");

export const componentsNavigation = toNavigationItems("components");
