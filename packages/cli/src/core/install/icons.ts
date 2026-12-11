import { readFileSync, writeFileSync } from "node:fs";
import { relative } from "node:path";
import { collectSourceFilesInRoots } from "../../lib/fs-walk";
import { readConfig, updateConfig } from "../../lib/config";
import { ValidationError } from "../../lib/errors";
import { info, success } from "../../lib/logger";
import { extractImports } from "../registry/extract";
import { ensureNpmDeps, readConsumerPackage, type DepInstaller } from "./deps";
import { resolveProjectSourceRoots } from "./targets";

/**
 * Tabler → lucide name map. Local bindings stay `IconX` after the rewrite,
 * so usages, typeof references, and icon records need no changes. Filled
 * tabler variants map to the base lucide icon plus a fill prop injected at
 * the JSX usage site; a few entries are approximate visual matches.
 */
export const TABLER_TO_LUCIDE = {
  IconAlertCircle: "CircleAlert",
  IconAlertTriangle: "TriangleAlert",
  IconArrowDown: "ArrowDown",
  IconArrowLeft: "ArrowLeft",
  IconArrowRight: "ArrowRight",
  IconArrowUp: "ArrowUp",
  IconArrowsSort: "ArrowUpDown",
  IconAspectRatio: "Ratio",
  IconBolt: "Zap",
  IconBoltOff: "ZapOff",
  IconCalendar: "Calendar",
  IconCalendarDue: "CalendarClock",
  IconCamera: "Camera",
  IconCameraOff: "CameraOff",
  IconCameraRotate: "SwitchCamera",
  IconCheck: "Check",
  IconChecklist: "ListChecks",
  IconChevronDown: "ChevronDown",
  IconChevronLeft: "ChevronLeft",
  IconChevronRight: "ChevronRight",
  IconChevronUp: "ChevronUp",
  IconChevronsDown: "ChevronsDown",
  IconChevronsLeft: "ChevronsLeft",
  IconChevronsRight: "ChevronsRight",
  IconChevronsUp: "ChevronsUp",
  IconCircle: "Circle",
  IconCircleCheck: "CircleCheck",
  IconCircleX: "CircleX",
  IconClock: "Clock",
  IconCloudOff: "CloudOff",
  IconColorPicker: "Pipette",
  IconCopy: "Copy",
  IconDots: "Ellipsis",
  IconDotsVertical: "EllipsisVertical",
  IconDownload: "Download",
  IconEdit: "Pencil",
  IconExternalLink: "ExternalLink",
  IconEye: "Eye",
  IconEyeOff: "EyeOff",
  IconFile: "File",
  IconFileOff: "FileX",
  IconFilter: "Filter",
  IconFolder: "Folder",
  IconFolderOpen: "FolderOpen",
  IconGrid3x3: "Grid3x3",
  IconGrid4x4: "Square",
  IconGridDots: "Grip",
  IconGripVertical: "GripVertical",
  IconHome: "House",
  IconInbox: "Inbox",
  IconInfoCircle: "Info",
  IconKeyboard: "Keyboard",
  IconLayoutGrid: "LayoutGrid",
  IconLayoutSidebar: "PanelLeft",
  IconLink: "Link",
  IconLoader: "Loader",
  IconLoader2: "LoaderCircle",
  IconLock: "Lock",
  IconMaximize: "Maximize",
  IconMenu2: "Menu",
  IconMessageCircle: "MessageCircle",
  IconMicrophone: "Mic",
  IconMicrophoneOff: "MicOff",
  IconMinimize: "Minimize",
  IconMinus: "Minus",
  IconMoon: "Moon",
  IconMusic: "Music",
  IconPaperclip: "Paperclip",
  IconPhoto: "Image",
  IconPhotoOff: "ImageOff",
  IconPin: "Pin",
  IconPinFilled: "Pin",
  IconPinnedOff: "PinOff",
  IconPlayerPause: "Pause",
  IconPlayerPlay: "Play",
  IconPlayerSkipForward: "SkipForward",
  IconPlus: "Plus",
  IconRefresh: "RefreshCw",
  IconRotateClockwise: "RotateCw",
  IconSearch: "Search",
  IconSelector: "ChevronsUpDown",
  IconSettings: "Settings",
  IconShare: "Share2",
  IconSlash: "Slash",
  IconSparkles: "Sparkles",
  IconSquare: "Square",
  IconStar: "Star",
  IconStarFilled: "Star",
  IconStarHalfFilled: "StarHalf",
  IconSun: "Sun",
  IconTable: "Table",
  IconTrash: "Trash2",
  IconTrendingDown: "TrendingDown",
  IconTrendingUp: "TrendingUp",
  IconUpload: "Upload",
  IconUser: "User",
  IconVideo: "Video",
  IconX: "X",
  IconZoomIn: "ZoomIn",
  IconZoomOut: "ZoomOut",
  IconZoomReset: "Focus",
} satisfies Record<string, string>;

function lucideTarget(source: string): string | undefined {
  if (!Object.hasOwn(TABLER_TO_LUCIDE, source)) return undefined;

  // SAFETY: Object.hasOwn above proves source is a key of TABLER_TO_LUCIDE.
  return TABLER_TO_LUCIDE[source as keyof typeof TABLER_TO_LUCIDE];
}

const TABLER_IMPORT =
  /import\s*\{([^}]+)\}\s*from\s*(["'])@tabler\/icons-react\2;?/g;

const FILLED_TAGS = ["IconPinFilled", "IconStarFilled"];

function injectFilledProps(content: string): string {
  let next = content;

  for (const tag of FILLED_TAGS) {
    next = next.replace(
      new RegExp(`<${tag}\\b(?![^>]*\\bfill=)`, "g"),
      `<${tag} fill="currentColor"`,
    );
  }

  return next;
}

// Tabler's `stroke` prop is the stroke width; lucide's `stroke` is a color.
function rewriteStrokeProps(content: string, locals: string[]): string {
  let next = content;

  for (const local of locals) {
    next = next.replace(
      new RegExp(`(<${local}\\b[^>]*?\\s)stroke=`, "g"),
      "$1strokeWidth=",
    );
  }

  return next;
}

/** Rewrite tabler icon imports to aliased lucide imports, keeping bindings. */
export function rewriteIconImports(content: string): string {
  const locals: string[] = [];

  const rewritten = content.replace(TABLER_IMPORT, (_match, clause: string) => {
    const bindings = clause
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);

    const mapped = bindings.map((binding) => {
      const [source, alias] = binding.split(/\s+as\s+/);
      const local = alias ?? source;
      const target = lucideTarget(source);

      if (!target) {
        throw new ValidationError(
          `No lucide-react mapping for tabler icon "${source}".`,
          'Keep iconLibrary: "tabler", or extend TABLER_TO_LUCIDE in the CLI.',
        );
      }

      locals.push(local);

      return `${target} as ${local}`;
    });

    return `import { ${mapped.join(", ")} } from "lucide-react";`;
  });

  return rewriteStrokeProps(injectFilledProps(rewritten), locals);
}

function projectSourceFiles(cwd: string): string[] {
  const roots = resolveProjectSourceRoots(cwd, readConfig(cwd));

  return collectSourceFilesInRoots([cwd, ...roots]);
}

/**
 * Convert every tabler-importing source file under the project's source roots to lucide.
 * Returns the rewritten paths relative to cwd.
 */
export function rewriteIconSources(cwd: string): string[] {
  const files = projectSourceFiles(cwd);

  const rewritten: string[] = [];

  for (const file of files) {
    const content = readFileSync(file, "utf-8");

    if (!content.includes("@tabler/icons-react")) continue;

    const next = rewriteIconImports(content);

    if (next !== content) {
      writeFileSync(file, next, "utf-8");
      rewritten.push(relative(cwd, file));
    }
  }

  return rewritten;
}

const TABLER_REQUIRE_RE = /\brequire\s*\(\s*(["'])@tabler\/icons-react\1\s*\)/;

function hasTablerImports(cwd: string): boolean {
  return projectSourceFiles(cwd).some((file) => {
    const content = readFileSync(file, "utf-8");

    if (!content.includes("@tabler/icons-react")) return false;

    if (TABLER_REQUIRE_RE.test(content)) return true;

    return extractImports(content, file).external.some(
      (imp) => imp.specifier === "@tabler/icons-react",
    );
  });
}

function hasLucideImports(cwd: string): boolean {
  return projectSourceFiles(cwd).some((file) =>
    readFileSync(file, "utf-8").includes('from "lucide-react"'),
  );
}

export interface ApplyIconOptions {
  yes?: boolean;
  installer?: DepInstaller;
}

/** Validate an icon-library choice, defaulting to the kit's tabler. */
export function resolveIconLibrary(value?: string): string {
  const iconLibrary = value ?? "tabler";

  if (iconLibrary !== "tabler" && iconLibrary !== "lucide") {
    throw new ValidationError(
      `Unknown icon library "${iconLibrary}".`,
      "Valid options: tabler, lucide.",
    );
  }

  return iconLibrary;
}

async function applyLucide(
  cwd: string,
  options: ApplyIconOptions,
): Promise<void> {
  const pkg = readConsumerPackage(cwd);

  await ensureNpmDeps(
    cwd,
    ["lucide-react"],
    { yes: options.yes },
    options.installer,
  );

  const rewritten = rewriteIconSources(cwd);

  if (rewritten.length > 0) {
    success(`Rewrote ${rewritten.length} source file(s) to lucide-react.`);
  }

  const hasTablerDep = Boolean(
    pkg.dependencies?.["@tabler/icons-react"] ||
    pkg.devDependencies?.["@tabler/icons-react"],
  );

  if (hasTablerDep) {
    if (hasTablerImports(cwd)) {
      info(
        "@tabler/icons-react is still imported in some files — keep it in package.json until remaining imports are updated.",
      );
    } else {
      info(
        "@tabler/icons-react is no longer imported — you can remove it from package.json.",
      );
    }
  }
}

/** Record the icon library, install its package, and convert sources to it. */
export async function applyIconLibrary(
  cwd: string,
  iconLibrary: string,
  options: ApplyIconOptions = {},
): Promise<void> {
  updateConfig(cwd, (current) => ({ ...current, iconLibrary }));

  if (iconLibrary === "lucide") {
    await applyLucide(cwd, options);

    return;
  }

  if (hasLucideImports(cwd)) {
    info(
      "Run 'kira-kit add --all --overwrite' to reinstall components with tabler icons.",
    );
  }
}
