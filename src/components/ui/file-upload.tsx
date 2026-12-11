/* oxlint-disable react/only-export-components -- variants and types are part of the public API */
"use client";

import * as React from "react";
import { resolveComponentDefaults } from "@/lib/component-utils";
import { Progress as ProgressPrimitive } from "@base-ui/react/progress";
import { cva } from "class-variance-authority";
import MDEditor from "@uiw/react-md-editor";
import rehypeSanitize from "rehype-sanitize";
import {
  IconUpload,
  IconX,
  IconFile,
  IconPhoto,
  IconVideo,
  IconMusic,
  IconZoomIn,
  IconZoomOut,
  IconRotateClockwise,
  IconDownload,
  IconChevronLeft,
  IconChevronRight,
  IconAlertCircle,
  IconCheck,
  IconLoader2,
} from "@tabler/icons-react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogBody,
  DialogClose,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "cn";
import { useReducedMotion } from "@/hooks/use-reduced-motion";

/* Public types                                                        */

export type FileUploadStatus =
  "idle" | "uploading" | "success" | "error" | "canceled";

export interface UploadedFile {
  id: string;
  file: File;
  status: FileUploadStatus;
  progress?: number;
  error?: string;
}

export type FileRejectionCode =
  "file-type" | "file-size" | "duplicate" | "file-count";

export interface FileRejection {
  file: File;
  code: FileRejectionCode;
  message: string;
}

export interface FileUploadContext {
  signal: AbortSignal;
  onProgress: (progress: number) => void;
}

export type FileUploadHandler = (
  file: File,
  context: FileUploadContext,
) => Promise<void>;

interface FileUploadSelectionProps {
  accept?: string;
  multiple?: boolean;
  maxSize?: number;
  maxFiles?: number;
  disabled?: boolean;
  className?: string;
  onFilesChange?: (files: UploadedFile[]) => void;
  onFilesRejected?: (rejections: FileRejection[]) => void;
  enablePreview?: boolean;
  id?: string;
  name?: string;
  capture?: "user" | "environment";
  size?: "sm" | "default" | "lg";
  "aria-label"?: string;
  "aria-labelledby"?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean;
  paste?: boolean;
  value?: File[];
  defaultValue?: File[];
  onValueChange?: (files: File[]) => void;
}

export type FileUploadTransportProps =
  | { uploadFile: FileUploadHandler; onUpload?: never }
  | { onUpload: (files: File[]) => Promise<void>; uploadFile?: never }
  | { onUpload?: undefined; uploadFile?: undefined };

export type FileUploadProps = FileUploadSelectionProps &
  FileUploadTransportProps;

export interface FilePreviewProps {
  file: UploadedFile;
  onRemove: (id: string) => void;
  onPreview?: () => void;
  disabled?: boolean;
  className?: string;
}

/* Variants                                                            */

const fileUploadVariants = cva(
  "relative flex flex-col items-center justify-center rounded-lg border-2 border-dashed text-center transition-[border-color,background-color] motion-reduce:transition-none",
  {
    variants: {
      size: {
        sm: "p-4",
        default: "p-6",
        lg: "p-8",
      },
    },
    defaultVariants: { size: "default" },
  },
);

/* Shared private helpers                                              */

const DEFAULT_MAX_SIZE = 10 * 1024 * 1024;
const DEFAULT_MAX_FILES = 10;

function formatFileSize(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const units = ["B", "KB", "MB", "GB", "TB"];

  const i = Math.min(
    Math.floor(Math.log(bytes) / Math.log(k)),
    units.length - 1,
  );

  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${units[i]}`;
}

function resolveLimits(maxSize?: number, maxFiles?: number) {
  const safeMaxSize =
    maxSize !== undefined && Number.isFinite(maxSize) && maxSize >= 0
      ? maxSize
      : DEFAULT_MAX_SIZE;

  const safeMaxFiles =
    maxFiles !== undefined && Number.isFinite(maxFiles) && maxFiles >= 0
      ? Math.floor(maxFiles)
      : DEFAULT_MAX_FILES;

  return { maxSize: safeMaxSize, maxFiles: safeMaxFiles };
}

function parseAcceptTokens(accept: string | undefined): string[] {
  if (!accept) return [];

  return accept
    .split(",")
    .map((t) => t.trim().toLowerCase())
    .filter((t) => t.length > 0);
}

function matchesAcceptToken(file: File, token: string): boolean {
  if (token.startsWith(".")) {
    return file.name.toLowerCase().endsWith(token);
  }

  if (token.endsWith("/*")) {
    const group = token.slice(0, -2);

    return file.type !== "" && file.type.toLowerCase().startsWith(`${group}/`);
  }

  return file.type !== "" && file.type.toLowerCase() === token;
}

function matchesAccept(file: File, accept: string | undefined): boolean {
  const tokens = parseAcceptTokens(accept);

  if (tokens.length === 0) return true;

  return tokens.some((t) => matchesAcceptToken(file, t));
}

function sameFileIdentity(a: File, b: File): boolean {
  return (
    a.name === b.name &&
    a.size === b.size &&
    a.lastModified === b.lastModified &&
    a.type === b.type
  );
}

function mediaKindOf(file: File): "image" | "video" | "audio" | undefined {
  const type = file.type.toLowerCase();

  if (type.startsWith("image/")) return "image";

  if (type.startsWith("video/")) return "video";

  if (type.startsWith("audio/")) return "audio";

  return undefined;
}

/** Creates and revokes one object URL bound to one File instance. */
function useFileObjectUrl(file: File | undefined): string | undefined {
  const [url, setUrl] = React.useState<string | undefined>(undefined);
  React.useEffect(() => {
    if (!file) {
      // oxlint-disable-next-line react/set-state-in-effect -- clearing the URL state when the File goes away; external object-URL synchronization
      setUrl(undefined);

      return;
    }

    const created = URL.createObjectURL(file);
    // oxlint-disable-next-line react/set-state-in-effect -- external object-URL synchronization; the created URL cannot be derived during render
    setUrl(created);

    return () => {
      URL.revokeObjectURL(created);
    };
  }, [file]);

  return url;
}

/* Internal queue entry: carries the live attempt controller, never exported. */
interface InternalEntry extends UploadedFile {
  abortController?: AbortController;
}

/** Outcome of one admission pass over candidate files. */
interface AdmissionResult {
  accepted: File[];
  rejected: FileRejection[];
}

function previewFallbackIcon(kind: ReturnType<typeof mediaKindOf>) {
  if (kind === "audio") return IconMusic;

  if (kind === "image") return IconPhoto;

  if (kind === "video") return IconVideo;

  return IconFile;
}

function uploadStatusText(
  status: UploadedFile["status"],
  progress: number | undefined,
  error: string | undefined,
) {
  if (status === "uploading") {
    const label =
      progress === undefined ? "Uploading" : `${Math.round(progress)}%`;

    return { text: label, tone: "muted" as const };
  }

  if (status === "success")
    return { text: "Uploaded", tone: "success" as const };

  if (status === "canceled")
    return { text: "Canceled", tone: "muted" as const };

  if (status === "error") return { text: error ?? "", tone: "error" as const };

  return null;
}

function toPublicEntry(entry: InternalEntry): UploadedFile {
  const { abortController: _ignored, ...rest } = entry;
  void _ignored;

  return rest;
}

/* Download helper                                                     */

interface PendingDownload {
  url: string;
  anchor: HTMLAnchorElement;
}

function downloadFile(
  file: File,
  activeUrl: string | undefined,
): PendingDownload {
  const temporary = activeUrl === undefined;
  const url = temporary ? URL.createObjectURL(file) : activeUrl;
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = file.name;
  document.body.appendChild(anchor);
  anchor.click();

  return { url, anchor };
}

function cleanupDownload(download: PendingDownload) {
  download.anchor.remove();
  URL.revokeObjectURL(download.url);
}

/* Media preview body                                                  */

function MediaPreviewFallback({
  icon: Icon,
  iconClassName,
  title,
  summary,
}: {
  icon: typeof IconAlertCircle;
  iconClassName: string;
  title: string;
  summary: string;
}) {
  return (
    <div className="flex flex-col items-center gap-2 text-center">
      <Icon className={iconClassName} aria-hidden="true" />
      <p className="text-sm font-medium">{title}</p>
      <p className="text-xs text-muted-foreground">{summary}</p>
    </div>
  );
}

function MediaPreviewBody({
  file,
  objectUrl,
  zoom = 1,
  rotation = 0,
  onMediaError,
  mediaFailed,
  interactive,
}: {
  file: File;
  objectUrl: string | undefined;
  zoom?: number;
  rotation?: number;
  onMediaError: () => void;
  mediaFailed: boolean;
  interactive: boolean;
}) {
  const kind = mediaKindOf(file);
  const fileSummary = `${formatFileSize(file.size)} \u2022 ${file.type || "Unknown type"}`;

  if (mediaFailed || !objectUrl) {
    return (
      <MediaPreviewFallback
        icon={IconAlertCircle}
        iconClassName="h-10 w-10 text-muted-foreground"
        title="Preview unavailable"
        summary={fileSummary}
      />
    );
  }

  if (kind === "image") {
    return (
      <img
        src={objectUrl}
        alt={file.name}
        onError={onMediaError}
        className="max-h-full max-w-full object-contain"
        style={{ transform: `scale(${zoom}) rotate(${rotation}deg)` }}
      />
    );
  }

  if (kind === "video") {
    return (
      // oxlint-disable-next-line jsx-a11y/media-has-caption -- local preview of a user-selected file has no caption source
      <video
        src={objectUrl}
        controls={interactive}
        preload="metadata"
        onError={onMediaError}
        className="max-h-full max-w-full"
      />
    );
  }

  if (kind === "audio") {
    return (
      <div className="flex w-full max-w-md flex-col items-center gap-3 rounded-lg border bg-background p-6">
        <IconMusic
          className="h-16 w-16 text-muted-foreground"
          aria-hidden="true"
        />
        {/* oxlint-disable-next-line jsx-a11y/media-has-caption -- local preview of a user-selected file has no caption source */}
        <audio
          src={objectUrl}
          controls={interactive}
          preload="metadata"
          onError={onMediaError}
          className="w-full"
        />
        <p className="text-sm font-medium">{file.name}</p>
        <p className="text-xs text-muted-foreground">{fileSummary}</p>
      </div>
    );
  }

  return (
    <MediaPreviewFallback
      icon={IconFile}
      iconClassName="h-16 w-16 text-muted-foreground"
      title={file.name}
      summary={fileSummary}
    />
  );
}

/* Preview dialog                                                      */

function isEditableTarget(
  target: HTMLElement | null,
  event: React.KeyboardEvent,
) {
  return (
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLMediaElement ||
    target?.isContentEditable
  );
}

function MarkdownPreviewBody({
  source,
  text,
}: {
  source: boolean;
  text: string | undefined;
}) {
  if (source) {
    return (
      <pre className="overflow-x-auto whitespace-pre-wrap wrap-break-word rounded-lg border bg-muted p-4 text-sm leading-6">
        <code>{text}</code>
      </pre>
    );
  }

  return (
    <MDEditor.Markdown
      source={text}
      skipHtml
      rehypePlugins={[rehypeSanitize]}
      disallowedElements={["img", "iframe", "style", "script"]}
      urlTransform={(url) =>
        /^https?:\/\//i.test(url) || /^mailto:/i.test(url) ? url : ""
      }
      style={{
        backgroundColor: "transparent",
        color: "var(--foreground)",
        fontFamily: "inherit",
        lineHeight: 1.7,
      }}
      className="[&_pre]:overflow-x-auto [&_pre]:bg-muted! [&_code]:text-foreground [&_a]:text-primary [&_table]:block [&_table]:overflow-x-auto [&_th]:bg-muted! [&_tr]:bg-transparent! [&_td]:border-border! [&_th]:border-border! [&_blockquote]:text-muted-foreground [&_h1]:border-border [&_h2]:border-border"
    />
  );
}

function MarkdownFilePreview({ file }: { file: File }) {
  const [document, setDocument] = React.useState<{
    file: File;
    text?: string;
    error?: string;
  }>();

  const [source, setSource] = React.useState(false);

  React.useEffect(() => {
    let current = true;
    file.text().then(
      (text) => {
        if (current) setDocument({ file, text });
      },
      () => {
        if (current)
          setDocument({
            file,
            error:
              "Preview unavailable. Download the original file to read it.",
          });
      },
    );

    return () => {
      current = false;
    };
  }, [file]);

  if (document?.file !== file)
    return (
      <p className="p-6 text-sm text-muted-foreground">Reading Markdown…</p>
    );

  if (document.error)
    return <p className="p-6 text-sm text-destructive">{document.error}</p>;

  return (
    <section
      data-slot="file-upload-markdown"
      className="mx-auto w-full max-w-4xl space-y-4 p-4 sm:p-8"
    >
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant={source ? "ghost" : "secondary"}
          aria-pressed={!source}
          onClick={() => setSource(false)}
        >
          Preview
        </Button>
        <Button
          type="button"
          variant={source ? "secondary" : "ghost"}
          aria-pressed={source}
          onClick={() => setSource(true)}
        >
          Source
        </Button>
        <span className="text-xs text-muted-foreground">
          Read-only · embedded HTML and images blocked
        </span>
      </div>
      <MarkdownPreviewBody source={source} text={document.text} />
    </section>
  );
}

function applyImagePreviewShortcut(
  event: React.KeyboardEvent,
  kind: string | undefined,
  setZoom: React.Dispatch<React.SetStateAction<number>>,
  setRotation: React.Dispatch<React.SetStateAction<number>>,
) {
  if (kind !== "image") return false;

  if (event.key === "+" || event.key === "=") {
    event.preventDefault();
    setZoom((zoom) => Math.min(3, zoom + 0.25));

    return true;
  }

  if (event.key === "-") {
    event.preventDefault();
    setZoom((zoom) => Math.max(0.5, zoom - 0.25));

    return true;
  }

  if (event.key === "r" || event.key === "R") {
    event.preventDefault();
    setRotation((rotation) => (rotation + 90) % 360);

    return true;
  }

  return false;
}

function PreviewImageToolbar({
  zoom,
  setZoom,
  setRotation,
}: {
  zoom: number;
  setZoom: React.Dispatch<React.SetStateAction<number>>;
  setRotation: React.Dispatch<React.SetStateAction<number>>;
}) {
  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label="Zoom out"
        title="Zoom out (−)"
        className="transition-[color,background-color,transform] active:scale-95 motion-reduce:transition-none motion-reduce:active:scale-100"
        disabled={zoom <= 0.5}
        onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}
      >
        <IconZoomOut aria-hidden="true" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label="Zoom in"
        title="Zoom in (+)"
        className="transition-[color,background-color,transform] active:scale-95 motion-reduce:transition-none motion-reduce:active:scale-100"
        disabled={zoom >= 3}
        onClick={() => setZoom((z) => Math.min(3, z + 0.25))}
      >
        <IconZoomIn aria-hidden="true" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        aria-label="Reset image zoom and rotation"
        title="Reset view"
        onClick={() => {
          setZoom(1);
          setRotation(0);
        }}
        className="min-w-16 tabular-nums"
      >
        {Math.round(zoom * 100)}%
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label="Rotate 90 degrees"
        onClick={() => setRotation((r) => (r + 90) % 360)}
      >
        <IconRotateClockwise aria-hidden="true" />
      </Button>
    </>
  );
}

function PreviewToolbar({
  file,
  kind,
  canNavigate,
  currentIndex,
  totalCount,
  zoom,
  setZoom,
  setRotation,
  onDownload,
}: {
  file: File;
  kind: ReturnType<typeof mediaKindOf>;
  canNavigate: boolean;
  currentIndex: number;
  totalCount: number;
  zoom: number;
  setZoom: React.Dispatch<React.SetStateAction<number>>;
  setRotation: React.Dispatch<React.SetStateAction<number>>;
  onDownload: () => void;
}) {
  return (
    <div
      data-slot="file-upload-preview-toolbar"
      className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b px-4 py-4 sm:px-6"
    >
      <div className="min-w-0 flex-1 basis-48 space-y-1">
        <DialogTitle className="text-base leading-6 wrap-anywhere">
          {file.name}
        </DialogTitle>
        <DialogDescription className="wrap-break-word text-sm leading-5">
          {formatFileSize(file.size)} &bull; {file.type || "Unknown type"}
          {canNavigate ? ` \u2022 ${currentIndex + 1} of ${totalCount}` : ""}
        </DialogDescription>
      </div>
      <div className="flex max-w-full flex-wrap items-center gap-1">
        {kind === "image" && (
          <PreviewImageToolbar
            zoom={zoom}
            setZoom={setZoom}
            setRotation={setRotation}
          />
        )}
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={`Download ${file.name}`}
          onClick={onDownload}
        >
          <IconDownload aria-hidden="true" />
        </Button>
        <DialogClose
          type="button"
          className="flex size-9 items-center justify-center rounded-lg text-muted-foreground transition-[color,background-color,transform] hover:bg-muted hover:text-foreground active:scale-95 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring motion-reduce:transition-none motion-reduce:active:scale-100"
          aria-label="Close preview"
        >
          <IconX aria-hidden="true" className="h-4 w-4" />
        </DialogClose>
      </div>
    </div>
  );
}

function handlePreviewKeyDown(
  event: React.KeyboardEvent,
  canNavigate: boolean,
  onNavigate: (direction: "prev" | "next") => void,
  kind: string | undefined,
  setZoom: React.Dispatch<React.SetStateAction<number>>,
  setRotation: React.Dispatch<React.SetStateAction<number>>,
) {
  // SAFETY: KeyboardEvent targets inside dialog content are DOM elements.
  const target = event.target as HTMLElement | null;

  if (isEditableTarget(target, event)) return;

  if (event.key === "ArrowLeft" && canNavigate) {
    event.preventDefault();
    onNavigate("prev");

    return;
  }

  if (event.key === "ArrowRight" && canNavigate) {
    event.preventDefault();
    onNavigate("next");

    return;
  }

  applyImagePreviewShortcut(event, kind, setZoom, setRotation);
}

function PreviewZoomImage({
  fileName,
  objectUrl,
  zoom,
  rotation,
  reducedMotion,
  onZoomToggle,
  onMediaError,
}: {
  fileName: string;
  objectUrl: string;
  zoom: number;
  rotation: number;
  reducedMotion: boolean;
  onZoomToggle: () => void;
  onMediaError: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={zoom > 1 ? "Zoom image out to fit" : "Zoom image in"}
      title={zoom > 1 ? "Click to fit image" : "Click to zoom image"}
      onClick={onZoomToggle}
      className={cn(
        "flex min-h-full w-full items-center justify-center rounded-lg focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring",
        zoom > 1 ? "cursor-zoom-out" : "cursor-zoom-in",
      )}
    >
      <img
        src={objectUrl}
        alt={fileName}
        onError={onMediaError}
        draggable={false}
        className={cn(
          "max-h-[65dvh] max-w-full select-none object-contain",
          !reducedMotion && "transition-transform duration-150 ease-out",
        )}
        style={{ transform: `scale(${zoom}) rotate(${rotation}deg)` }}
      />
    </button>
  );
}

type PreviewDialogBodyProps = {
  file: UploadedFile;
  markdown: boolean;
  kind: ReturnType<typeof mediaKindOf>;
  objectUrl: string | undefined;
  mediaFailed: boolean;
  setMediaFailed: React.Dispatch<React.SetStateAction<boolean>>;
  zoom: number;
  setZoom: React.Dispatch<React.SetStateAction<number>>;
  rotation: number;
  reducedMotion: boolean;
};

function PreviewDialogBody({
  file,
  markdown,
  kind,
  objectUrl,
  mediaFailed,
  setMediaFailed,
  zoom,
  setZoom,
  rotation,
  reducedMotion,
}: PreviewDialogBodyProps) {
  let content: React.JSX.Element;

  if (markdown) {
    content = <MarkdownFilePreview key={file.id} file={file.file} />;
  } else if (kind === "image" && objectUrl && !mediaFailed) {
    content = (
      <PreviewZoomImage
        fileName={file.file.name}
        objectUrl={objectUrl}
        zoom={zoom}
        rotation={rotation}
        reducedMotion={reducedMotion}
        onZoomToggle={() => setZoom((current) => (current > 1 ? 1 : 2))}
        onMediaError={() => setMediaFailed(true)}
      />
    );
  } else {
    content = (
      <MediaPreviewBody
        key={file.id}
        file={file.file}
        objectUrl={objectUrl}
        onMediaError={() => setMediaFailed(true)}
        mediaFailed={mediaFailed}
        interactive
      />
    );
  }

  return (
    <DialogBody
      className={cn(
        "relative min-h-0 flex-1 overflow-auto",
        !markdown && "flex items-center justify-center p-4",
      )}
    >
      {content}
      {kind === "image" && !mediaFailed && (
        <output
          aria-live="polite"
          className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full border bg-background/90 px-3 py-1 text-xs tabular-nums text-muted-foreground"
        >
          {Math.round(zoom * 100)}% · {rotation}° · Click image to{" "}
          {zoom > 1 ? "fit" : "zoom"}
        </output>
      )}
    </DialogBody>
  );
}

function PreviewNavigationButtons({
  onNavigate,
}: {
  onNavigate: (direction: "prev" | "next") => void;
}) {
  return (
    <>
      <button
        type="button"
        onClick={() => onNavigate("prev")}
        className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-background/80 p-2 backdrop-blur hover:bg-background focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
        aria-label="Previous file"
      >
        <IconChevronLeft aria-hidden="true" className="h-5 w-5" />
      </button>
      <button
        type="button"
        onClick={() => onNavigate("next")}
        className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-background/80 p-2 backdrop-blur hover:bg-background focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
        aria-label="Next file"
      >
        <IconChevronRight aria-hidden="true" className="h-5 w-5" />
      </button>
    </>
  );
}

function downloadPreviewFile(file: File, objectUrl: string | undefined) {
  const pending = downloadFile(file, objectUrl);

  if (pending.url === objectUrl) {
    // Reused live view URL: detach the anchor only, never revoke it.
    pending.anchor.remove();
  } else {
    cleanupDownload(pending);
  }
}

type PreviewDialogContentProps = {
  file: UploadedFile;
  files: UploadedFile[];
  onClose: () => void;
  onNavigate: (direction: "prev" | "next") => void;
  openerRef: React.RefObject<HTMLElement | null>;
};

function resolvePreviewMeta(file: UploadedFile, files: UploadedFile[]) {
  return {
    kind: mediaKindOf(file.file),
    currentIndex: files.findIndex((f) => f.id === file.id),
    canNavigate: files.length > 1,
    markdown:
      /\.(md|markdown)$/i.test(file.file.name) ||
      file.file.type === "text/markdown",
  };
}

function usePreviewMediaState(file: UploadedFile) {
  const [zoom, setZoom] = React.useState(1);
  const [rotation, setRotation] = React.useState(0);
  const [mediaFailed, setMediaFailed] = React.useState(false);

  // Reset before commit when the media identity changes; keyed media remounts.
  const [previousFile, setPreviousFile] = React.useState(file);

  if (previousFile !== file) {
    setPreviousFile(file);
    setZoom(1);
    setRotation(0);
    setMediaFailed(false);
  }

  return {
    zoom,
    setZoom,
    rotation,
    setRotation,
    mediaFailed,
    setMediaFailed,
  };
}

function PreviewDialogContent({
  file,
  files,
  onClose,
  onNavigate,
  openerRef,
}: PreviewDialogContentProps) {
  const { zoom, setZoom, rotation, setRotation, mediaFailed, setMediaFailed } =
    usePreviewMediaState(file);

  const reducedMotion = useReducedMotion();
  const objectUrl = useFileObjectUrl(file.file);

  const meta = resolvePreviewMeta(file, files);

  const focusFinal = () => {
    const opener = openerRef.current;

    if (opener && opener.isConnected) opener.focus();
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) {
          focusFinal();
          onClose();
        }
      }}
    >
      <DialogContent
        size="full"
        onKeyDown={(event) =>
          handlePreviewKeyDown(
            event,
            meta.canNavigate,
            onNavigate,
            meta.kind,
            setZoom,
            setRotation,
          )
        }
        finalFocus={focusFinal}
        showCloseButton={false}
        scrollable
        className="h-full max-h-full gap-0 p-0"
      >
        <PreviewToolbar
          file={file.file}
          kind={meta.kind}
          canNavigate={meta.canNavigate}
          currentIndex={meta.currentIndex}
          totalCount={files.length}
          zoom={zoom}
          setZoom={setZoom}
          setRotation={setRotation}
          onDownload={() => downloadPreviewFile(file.file, objectUrl)}
        />
        <PreviewDialogBody
          file={file}
          markdown={meta.markdown}
          kind={meta.kind}
          objectUrl={objectUrl}
          mediaFailed={mediaFailed}
          setMediaFailed={setMediaFailed}
          zoom={zoom}
          setZoom={setZoom}
          rotation={rotation}
          reducedMotion={reducedMotion}
        />
        {meta.canNavigate && (
          <PreviewNavigationButtons onNavigate={onNavigate} />
        )}
      </DialogContent>
    </Dialog>
  );
}

/* FilePreview (standalone renderer)                                   */

function FilePreviewThumbnail({
  showThumbnail,
  kind,
  thumbnailUrl,
  file,
  onMediaError,
  mediaFailed,
  onPreview,
  disabled,
}: {
  showThumbnail: boolean;
  kind: ReturnType<typeof mediaKindOf>;
  thumbnailUrl: string | undefined;
  file: UploadedFile;
  onMediaError: () => void;
  mediaFailed: boolean;
  onPreview: (() => void) | undefined;
  disabled: boolean;
}) {
  return (
    <div className="relative flex aspect-square items-center justify-center bg-muted">
      {showThumbnail && kind === "image" && (
        <img
          src={thumbnailUrl}
          alt={file.file.name}
          onError={onMediaError}
          className="h-full w-full object-cover"
        />
      )}
      {showThumbnail && kind === "video" && (
        <video
          src={thumbnailUrl}
          preload="metadata"
          muted
          onError={onMediaError}
          className="h-full w-full object-cover"
        />
      )}
      {!showThumbnail && (
        // kira-kit-ignore spacing-scale: compact optical gap below the 8px tier; pre-contract density metric kept
        <div className="flex flex-col items-center gap-1.5 p-4 text-center">
          {React.createElement(previewFallbackIcon(kind), {
            className: "h-8 w-8 text-muted-foreground",
            "aria-hidden": true,
          })}
          <span className="max-w-full truncate px-2 text-xs text-muted-foreground">
            {mediaFailed ? "Preview unavailable" : file.file.name}
          </span>
        </div>
      )}
      {onPreview && !disabled && (
        <button
          type="button"
          data-slot="file-upload-preview-trigger"
          onClick={onPreview}
          className="absolute inset-0 flex items-end justify-start bg-linear-to-t from-black/40 to-transparent p-2 opacity-0 hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring motion-reduce:transition-none"
          aria-label={`Preview ${file.file.name}`}
        >
          {/* kira-kit-ignore spacing-scale: file chip uses badge-tier compact padding */}
          <span className="rounded bg-background/90 px-1.5 py-0.5 text-xs font-medium">
            Preview
          </span>
        </button>
      )}
    </div>
  );
}

function FilePreviewMetadata({
  file,
  status,
}: {
  file: UploadedFile;
  status: ReturnType<typeof uploadStatusText>;
}) {
  return (
    <div className="p-2">
      <p className="truncate text-xs font-medium" title={file.file.name}>
        {file.file.name}
      </p>
      <p className="text-xs text-muted-foreground">
        {formatFileSize(file.file.size)}
      </p>
      {status && status.tone === "muted" && (
        <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
          {file.status === "uploading" && (
            <IconLoader2
              className="h-3 w-3 animate-spin motion-reduce:animate-none"
              aria-hidden="true"
            />
          )}
          {status.text}
        </p>
      )}
      {status && status.tone === "success" && (
        <p className="mt-1 flex items-center gap-1 text-xs text-success">
          <IconCheck className="h-3 w-3" aria-hidden="true" /> {status.text}
        </p>
      )}
      {status && status.tone === "error" && (
        <p className="mt-1 text-xs text-destructive" role="alert">
          {status.text}
        </p>
      )}
    </div>
  );
}

function FilePreview({
  file,
  onRemove,
  onPreview,
  disabled = false,
  className,
}: FilePreviewProps) {
  const kind = mediaKindOf(file.file);

  const thumbnailUrl = useFileObjectUrl(
    kind === "image" || kind === "video" ? file.file : undefined,
  );

  const [mediaFailed, setMediaFailed] = React.useState(false);

  const showThumbnail = thumbnailUrl !== undefined && !mediaFailed;
  const status = uploadStatusText(file.status, file.progress, file.error);

  return (
    <div
      data-slot="file-upload-item"
      className={cn(
        "group relative overflow-hidden rounded-lg border bg-background transition-[border-color] motion-reduce:transition-none",
        file.status === "error" && "border-destructive",
        file.status === "success" && "border-success",
        className,
      )}
    >
      <FilePreviewThumbnail
        showThumbnail={showThumbnail}
        kind={kind}
        thumbnailUrl={thumbnailUrl}
        file={file}
        onMediaError={() => setMediaFailed(true)}
        mediaFailed={mediaFailed}
        onPreview={onPreview}
        disabled={disabled}
      />{" "}
      <FilePreviewMetadata file={file} status={status} />
      {!disabled && (
        <button
          type="button"
          data-slot="file-upload-remove"
          onClick={() => onRemove(file.id)}
          className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-background/80 hover:bg-destructive hover:text-destructive-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
          aria-label={`Remove ${file.file.name}`}
        >
          {/* kira-kit-ignore spacing-scale: 14px icon optically matches sm/compact controls; documented half-step exception */}
          <IconX className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

/* Per-file progress row                                               */

function FileUploadProgressRow({ entry }: { entry: UploadedFile }) {
  const reducedMotion = useReducedMotion();

  if (entry.status !== "uploading") return null;

  const progress = entry.progress;

  const reported = progress !== undefined && Number.isFinite(progress);

  // A reported 100 is not success: cap at 99 so it never announces completion early.
  const value = reported ? Math.min(Math.max(progress, 0), 99) : null;
  const finishing = reported && progress >= 100;

  return (
    <div data-slot="file-upload-progress" className="mt-2 space-y-1">
      {/* kira-kit-ignore spacing-scale: data-viz track hairline, not a control height */}
      <ProgressPrimitive.Root
        value={value}
        aria-label={`Uploading ${entry.file.name}`}
        aria-valuetext={finishing ? "Finishing upload" : undefined}
        className="relative h-1.5 w-full overflow-hidden rounded-full bg-muted"
        data-slot="file-upload-progress-track"
      >
        <ProgressPrimitive.Indicator
          style={{
            width: "100%",
            transform: `scaleX(${(value ?? 0) / 100})`,
            transformOrigin: "left",
          }}
          className={cn(
            "h-full rounded-full bg-primary",
            !reducedMotion && "transition-transform duration-150",
          )}
          data-slot="file-upload-progress-indicator"
        />
      </ProgressPrimitive.Root>
      <p className="text-xs text-muted-foreground">
        {finishing ? "Finishing" : "Uploading"}
      </p>
    </div>
  );
}

/* Admission & upload helpers                                          */

function admitFiles(
  candidates: File[],
  retained: File[],
  accept: string | undefined,
  maxSize: number,
  maxFiles: number,
): AdmissionResult {
  const accepted: File[] = [];
  const rejected: FileRejection[] = [];
  const seen = [...retained];
  let capacity = maxFiles - retained.length;

  for (const file of candidates) {
    if (!matchesAccept(file, accept)) {
      rejected.push({
        file,
        code: "file-type",
        message: `${file.name}: Choose a file matching ${accept}.`,
      });
      continue;
    }

    if (file.size > maxSize) {
      rejected.push({
        file,
        code: "file-size",
        message: `${file.name}: File exceeds ${formatFileSize(maxSize)}.`,
      });
      continue;
    }

    if (seen.some((s) => sameFileIdentity(s, file))) {
      rejected.push({
        file,
        code: "duplicate",
        message: `${file.name}: This file is already selected.`,
      });
      continue;
    }

    if (capacity <= 0) {
      rejected.push({
        file,
        code: "file-count",
        message: `${file.name}: You can select at most ${maxFiles} file(s).`,
      });
      continue;
    }

    accepted.push(file);
    seen.push(file);
    capacity -= 1;
  }

  return { accepted, rejected };
}

function ingestSingleFileSelection({
  accepted,
  rejected,
  candidates,
  maxFiles,
  announce,
  allocateId,
  commit,
}: {
  accepted: File[];
  rejected: FileRejection[];
  candidates: File[];
  maxFiles: number;
  announce: (count: number, rejected: FileRejection[]) => void;
  allocateId: () => string;
  commit: (
    update: (prev: InternalEntry[]) => InternalEntry[],
    notify: boolean,
  ) => void;
}) {
  // First valid nonduplicate candidate replaces the selection; the rest are rejected by count.
  if (accepted.length === 0) {
    announce(0, rejected);

    return;
  }

  const taken = accepted[0];

  const overflow: FileRejection[] = candidates
    .filter(
      (candidate) =>
        accepted.includes(candidate) &&
        candidate !== taken &&
        !rejected.some((item) => item.file === candidate),
    )
    .map((file) => ({
      file,
      code: "file-count",
      message: `${file.name}: You can select at most ${maxFiles} file(s).`,
    }));

  announce(1, [...rejected, ...overflow]);

  commit((previous) => {
    const existing = previous.find((entry) =>
      sameFileIdentity(entry.file, taken),
    );

    return existing
      ? [{ ...existing, id: allocateId() }]
      : [{ id: allocateId(), file: taken, status: "idle" as const }];
  }, true);
}

function isCurrentFileUploadAttempt(
  token: number,
  attemptTokenRef: { current: number },
  controller: AbortController,
) {
  return token === attemptTokenRef.current && !controller.signal.aborted;
}

function getFileUploadErrorMessage(error: Error) {
  return error.message || "Upload failed. Try again.";
}

function createFileUploadContext({
  token,
  attemptTokenRef,
  controller,
  patchEntry,
  entryId,
}: {
  token: number;
  attemptTokenRef: { current: number };
  controller: AbortController;
  patchEntry: (
    entryId: string,
    patch: (entry: InternalEntry) => InternalEntry,
  ) => void;
  entryId: string;
}): FileUploadContext {
  return {
    signal: controller.signal,
    onProgress: (progress) => {
      if (!isCurrentFileUploadAttempt(token, attemptTokenRef, controller))
        return;

      if (!Number.isFinite(progress)) return;

      const clamped = Math.min(Math.max(progress, 0), 100);
      patchEntry(entryId, (entry) =>
        entry.id === entryId && entry.status === "uploading"
          ? { ...entry, progress: clamped }
          : entry,
      );
    },
  };
}

/* State hooks                                                         */

function useFileUploadEntries({
  value,
  defaultValue,
  onValueChange,
  onFilesChange,
  allocateId,
}: Pick<
  FileUploadProps,
  "value" | "defaultValue" | "onValueChange" | "onFilesChange"
> & {
  allocateId: () => string;
}) {
  const controlled = value !== undefined;

  const makeInitial = (files: File[] | undefined): InternalEntry[] =>
    (files ?? []).map((f) => ({
      id: allocateId(),
      file: f,
      status: "idle" as const,
    }));

  const [uncontrolledEntries, setUncontrolledEntries] = React.useState<
    InternalEntry[]
  >(() => makeInitial(defaultValue));

  const [controlledEntries, setControlledEntries] = React.useState<
    InternalEntry[]
  >(() => makeInitial(value));

  const entries = controlled ? controlledEntries : uncontrolledEntries;
  const entriesRef = React.useRef<InternalEntry[]>(entries);

  React.useLayoutEffect(() => {
    entriesRef.current = entries;
  }, [entries]);

  // Render-time previous-value reconciliation for controlled File identity.
  const [prevControlledValue, setPrevControlledValue] = React.useState<
    File[] | undefined
  >(value);

  if (controlled && value !== prevControlledValue) {
    setPrevControlledValue(value);
    setControlledEntries((prev) =>
      (value ?? []).map(
        (f) =>
          prev.find((e) => e.file === f) ?? {
            id: allocateId(),
            file: f,
            status: "idle",
          },
      ),
    );
  }

  // One mutation path. `emit` marks selection changes: they propose a new
  // File[] to the parent (controlled) or fire the snapshot callbacks
  // (uncontrolled). Progress/status-only updates pass emit=false and never
  // touch selection callbacks.
  const commit = React.useCallback(
    (updater: (prev: InternalEntry[]) => InternalEntry[], emit: boolean) => {
      if (controlled) {
        if (!emit) {
          setControlledEntries(updater);

          return;
        }

        // Controlled selection change: propose once via onValueChange; the
        // parent's next value reconciles internal entries. No echo of
        // onFilesChange.
        onValueChange?.(updater(entriesRef.current).map((e) => e.file));

        return;
      }

      setUncontrolledEntries((prev) => {
        const next = updater(prev);

        if (emit) {
          onValueChange?.(next.map((e) => e.file));
          onFilesChange?.(next.map(toPublicEntry));
        }

        return next;
      });
    },
    [controlled, onValueChange, onFilesChange],
  );

  return {
    controlled,
    entries,
    entriesRef,
    setUncontrolledEntries,
    commit,
  };
}

type UploadPatchEntry = (
  entryId: string,
  patch: (entry: InternalEntry) => InternalEntry,
) => void;

async function executePerFileAttempt({
  entry,
  disabled,
  uploadFile,
  entriesRef,
  perFileBusyRef,
  setPerFileBusy,
  attemptTokenRef,
  patchEntry,
  setStatusMessage,
  onStartNext,
}: {
  entry: InternalEntry;
  disabled: boolean;
  uploadFile: FileUploadHandler | undefined;
  entriesRef: React.RefObject<InternalEntry[]>;
  perFileBusyRef: { current: boolean };
  setPerFileBusy: React.Dispatch<React.SetStateAction<boolean>>;
  attemptTokenRef: { current: number };
  patchEntry: UploadPatchEntry;
  setStatusMessage: React.Dispatch<React.SetStateAction<string>>;
  onStartNext: (nextId: string) => void;
}) {
  perFileBusyRef.current = true;
  setPerFileBusy(true);
  const token = ++attemptTokenRef.current;
  const controller = new AbortController();

  patchEntry(entry.id, (e) => ({
    ...e,
    status: "uploading",
    progress: undefined,
    error: undefined,
    abortController: controller,
  }));

  const context = createFileUploadContext({
    token,
    attemptTokenRef,
    controller,
    patchEntry,
    entryId: entry.id,
  });

  try {
    await uploadFile?.(entry.file, context);

    if (!isCurrentFileUploadAttempt(token, attemptTokenRef, controller)) return;
    patchEntry(entry.id, (e) =>
      e.status === "uploading" ? { ...e, status: "success", progress: 100 } : e,
    );
    setStatusMessage(`Uploaded ${entry.file.name}.`);
  } catch (error) {
    if (!isCurrentFileUploadAttempt(token, attemptTokenRef, controller)) return;

    const message =
      error instanceof Error
        ? getFileUploadErrorMessage(error)
        : "Upload failed. Try again.";

    patchEntry(entry.id, (e) =>
      e.status === "uploading" ? { ...e, status: "error", error: message } : e,
    );
    setStatusMessage(message);
  } finally {
    if (token === attemptTokenRef.current) {
      perFileBusyRef.current = false;
      setPerFileBusy(false);

      // Sequential run: start the next idle item in selection order.
      const next = entriesRef.current.find((e) => e.status === "idle");

      if (next && !disabled) onStartNext(next.id);
    }
  }
}

function useBatchUpload({
  transportMode,
  disabled,
  onUpload,
  entriesRef,
  commit,
  setStatusMessage,
}: {
  transportMode: "batch" | "perFile" | "none";
  disabled: boolean;
  onUpload: ((files: File[]) => Promise<void>) | undefined;
  entriesRef: React.RefObject<InternalEntry[]>;
  commit: (
    updater: (prev: InternalEntry[]) => InternalEntry[],
    emit: boolean,
  ) => void;
  setStatusMessage: React.Dispatch<React.SetStateAction<string>>;
}) {
  const [batchBusy, setBatchBusy] = React.useState(false);
  const batchBusyRef = React.useRef(false);

  const runBatchUpload = React.useCallback(async () => {
    if (transportMode !== "batch" || disabled || batchBusyRef.current) return;
    const snapshot = entriesRef.current.map((e) => e.file);

    if (snapshot.length === 0) return;
    batchBusyRef.current = true;
    setBatchBusy(true);

    const markAll = (status: FileUploadStatus, error?: string) => {
      commit(
        (prev) =>
          prev.map((e) =>
            status === "error"
              ? { ...e, status, error }
              : { ...e, status, error, progress: undefined },
          ),
        false,
      );
    };

    markAll("uploading");

    try {
      await onUpload?.(snapshot);

      if (batchBusyRef.current) {
        markAll("success");
        setStatusMessage("Upload finished.");
      }
    } catch (error) {
      if (batchBusyRef.current) {
        const message =
          error instanceof Error
            ? getFileUploadErrorMessage(error)
            : "Upload failed. Try again.";

        markAll("error", message);
        setStatusMessage(message);
      }
    } finally {
      batchBusyRef.current = false;
      setBatchBusy(false);
    }
  }, [transportMode, disabled, onUpload, commit, entriesRef, setStatusMessage]);

  return { batchBusy, setBatchBusy, batchBusyRef, runBatchUpload };
}

type PerFileUploadOptions = {
  transportMode: "batch" | "perFile" | "none";
  disabled: boolean;
  uploadFile: FileUploadHandler | undefined;
  entriesRef: React.RefObject<InternalEntry[]>;
  commit: (
    updater: (prev: InternalEntry[]) => InternalEntry[],
    emit: boolean,
  ) => void;
  setStatusMessage: React.Dispatch<React.SetStateAction<string>>;
};

function usePerFileUpload({
  transportMode,
  disabled,
  uploadFile,
  entriesRef,
  commit,
  setStatusMessage,
}: PerFileUploadOptions) {
  const [perFileBusy, setPerFileBusy] = React.useState(false);
  const perFileBusyRef = React.useRef(false);
  const attemptTokenRef = React.useRef(0);

  // Patch one entry without touching selection callbacks.
  const patchEntry = React.useCallback(
    (entryId: string, patch: (e: InternalEntry) => InternalEntry) => {
      commit(
        (prev) => prev.map((e) => (e.id === entryId ? patch(e) : e)),
        false,
      );
    },
    [commit],
  );

  const startAttempt = (entryId: string) => {
    if (transportMode !== "perFile" || disabled || perFileBusyRef.current)
      return;
    const entry = entriesRef.current.find((e) => e.id === entryId);

    if (!entry || entry.status === "uploading") return;

    void executePerFileAttempt({
      entry,
      disabled,
      uploadFile,
      entriesRef,
      perFileBusyRef,
      setPerFileBusy,
      attemptTokenRef,
      patchEntry,
      setStatusMessage,
      onStartNext: startAttempt,
    });
  };

  const startPerFileRun = () => {
    if (transportMode !== "perFile" || disabled || perFileBusyRef.current)
      return;
    const first = entriesRef.current.find((e) => e.status === "idle");

    if (first) startAttempt(first.id);
  };

  const cancelAttempt = (entryId: string) => {
    const entry = entriesRef.current.find((e) => e.id === entryId);

    if (!entry || entry.status !== "uploading") return;
    entry.abortController?.abort();
    attemptTokenRef.current += 1;
    perFileBusyRef.current = false;
    setPerFileBusy(false);
    patchEntry(entryId, (e) => ({
      ...e,
      status: "canceled",
      progress: undefined,
    }));
    setStatusMessage(`Canceled ${entry.file.name}.`);
    // Scheduler freed without waiting for an adapter that ignores AbortSignal.
    const next = entriesRef.current.find((e) => e.status === "idle");

    if (next && !disabled) startAttempt(next.id);
  };

  const retryAttempt = (entryId: string) => {
    if (perFileBusyRef.current) return;
    const entry = entriesRef.current.find((e) => e.id === entryId);

    if (!entry || (entry.status !== "error" && entry.status !== "canceled"))
      return;
    startAttempt(entryId);
  };

  return {
    perFileBusy,
    setPerFileBusy,
    perFileBusyRef,
    attemptTokenRef,
    startPerFileRun,
    cancelAttempt,
    retryAttempt,
  };
}

function useFileUploadTransports({
  transportMode,
  disabled,
  uploadFile,
  onUpload,
  entriesRef,
  commit,
  setStatusMessage,
}: {
  transportMode: "batch" | "perFile" | "none";
  disabled: boolean;
  uploadFile: FileUploadHandler | undefined;
  onUpload: ((files: File[]) => Promise<void>) | undefined;
  entriesRef: React.RefObject<InternalEntry[]>;
  commit: (
    updater: (prev: InternalEntry[]) => InternalEntry[],
    emit: boolean,
  ) => void;
  setStatusMessage: React.Dispatch<React.SetStateAction<string>>;
}) {
  const batch = useBatchUpload({
    transportMode,
    disabled,
    onUpload,
    entriesRef,
    commit,
    setStatusMessage,
  });

  const perFile = usePerFileUpload({
    transportMode,
    disabled,
    uploadFile,
    entriesRef,
    commit,
    setStatusMessage,
  });

  const { batchBusyRef, setBatchBusy } = batch;
  const { perFileBusyRef, setPerFileBusy, attemptTokenRef } = perFile;

  React.useEffect(() => {
    if (disabled) {
      entriesRef.current.forEach((e) => e.abortController?.abort());
      batchBusyRef.current = false;
      setBatchBusy(false);
      perFileBusyRef.current = false;
      setPerFileBusy(false);
      attemptTokenRef.current += 1;
      commit(
        (prev) =>
          prev.map((e) =>
            e.status === "uploading"
              ? { ...e, status: "canceled", progress: undefined }
              : e,
          ),
        false,
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- invalidate only on disabled transitions
  }, [disabled]);

  React.useEffect(() => {
    return () => {
      // oxlint-disable-next-line react-hooks/exhaustive-deps -- Cleanup must cancel the latest pending operation or timer stored in this stable ref, including work started after effect setup.
      entriesRef.current.forEach((e) => e.abortController?.abort());
      batchBusyRef.current = false;
      perFileBusyRef.current = false;
    };
  }, [entriesRef, batchBusyRef, perFileBusyRef]);

  return {
    batchBusy: batch.batchBusy,
    setBatchBusy,
    runBatchUpload: batch.runBatchUpload,
    perFileBusy: perFile.perFileBusy,
    setPerFileBusy,
    startPerFileRun: perFile.startPerFileRun,
    cancelAttempt: perFile.cancelAttempt,
    retryAttempt: perFile.retryAttempt,
  };
}

/* FileUpload sections                                                 */

type FileUploadInternalContextValue = ReturnType<typeof useFileUploadModel> &
  ReturnType<typeof resolveFileUploadSummary> & {
    props: FileUploadProps;
  };

const FileUploadInternalContext =
  React.createContext<FileUploadInternalContextValue | null>(null);

function useFileUploadInternal() {
  const ctx = React.useContext(FileUploadInternalContext);

  if (!ctx) {
    throw new Error("FileUpload section must be rendered inside FileUpload.");
  }

  return ctx;
}

function FileUploadDropzone() {
  const {
    props,
    config,
    describedBy,
    pickerId,
    inputRef,
    chooseButtonRef,
    dragPaste,
    ingestion,
  } = useFileUploadInternal();

  return (
    <div
      data-slot="file-upload-dropzone"
      className={cn(
        fileUploadVariants({ size: config.size }),
        dragPaste.isDragging
          ? "border-primary bg-primary/5"
          : "border-muted-foreground/25",
        config.disabled && "opacity-60",
      )}
      onDragEnter={dragPaste.handleDragEnter}
      onDragOver={dragPaste.handleDragOver}
      onDragLeave={dragPaste.handleDragLeave}
      onDrop={dragPaste.handleDrop}
      aria-labelledby={props["aria-labelledby"]}
      aria-label={props["aria-label"]}
      aria-describedby={describedBy || undefined}
      aria-invalid={props["aria-invalid"] || undefined}
    >
      <input
        ref={inputRef}
        id={pickerId}
        name={props.name}
        type="file"
        accept={props.accept}
        multiple={config.multiple}
        capture={props.capture}
        disabled={config.disabled}
        onChange={(event) => {
          ingestion.ingestFiles(event.target.files);
          // Clear so re-selecting the same file fires change again.
          event.target.value = "";
        }}
        className="sr-only"
        data-slot="file-upload-input"
        tabIndex={-1}
        aria-hidden="true"
      />
      <IconUpload
        className="mb-2 h-8 w-8 text-muted-foreground"
        aria-hidden="true"
      />
      <p className="text-sm font-medium">Drag &amp; drop files here</p>
      <p className="mt-1 text-xs text-muted-foreground">
        {props.accept ? `Accepts: ${props.accept}` : "All file types"}
        {" \u2022 "}
        {`Max ${formatFileSize(config.effMaxSize)}`}
        {" \u2022 "}
        {`Max ${config.effMaxFiles} file${config.effMaxFiles === 1 ? "" : "s"}`}
      </p>
      <Button
        ref={chooseButtonRef}
        type="button"
        variant="outline"
        size="sm"
        disabled={config.disabled}
        onClick={() => inputRef.current?.click()}
        className="mt-3 transition-[color,background-color,border-color,box-shadow,opacity]"
        data-slot="file-upload-trigger"
      >
        Choose files
      </Button>
    </div>
  );
}

function FileUploadErrors() {
  const { errorsId, rejections, setRejections } = useFileUploadInternal();

  if (rejections.length === 0) return null;

  return (
    <div data-slot="file-upload-errors" id={errorsId} className="space-y-1">
      {rejections.map((rejection, index) => (
        <p
          key={`${rejection.file.name}-${rejection.file.size}-${rejection.file.lastModified}-${rejection.code}`}
          data-slot="file-upload-error"
          className="flex items-center justify-between gap-2 rounded-md border border-destructive/40 bg-destructive/5 px-2 py-1 text-xs text-destructive"
        >
          <span>{rejection.message}</span>
          <button
            type="button"
            onClick={() =>
              setRejections((prev) => prev.filter((_, i) => i !== index))
            }
            className="shrink-0 rounded p-0.5 hover:bg-destructive/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label={`Dismiss error for ${rejection.file.name}`}
          >
            <IconX className="h-3 w-3" aria-hidden="true" />
          </button>
        </p>
      ))}
    </div>
  );
}

function FileUploadList() {
  const {
    listRef,
    publicEntries,
    lockMutations,
    config,
    transport,
    openerRef,
    chooseButtonRef,
    ingestion,
    setPreviewId,
  } = useFileUploadInternal();

  if (publicEntries.length === 0) return null;

  return (
    <div
      ref={listRef}
      data-slot="file-upload-list"
      className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4"
    >
      {publicEntries.map((file) => (
        <div key={file.id}>
          <FilePreview
            file={file}
            onRemove={ingestion.removeFile}
            disabled={lockMutations && file.status !== "uploading"}
            onPreview={
              config.enablePreview
                ? () => {
                    openerRef.current = chooseButtonRef.current;
                    setPreviewId(file.id);
                  }
                : undefined
            }
          />
          <FileUploadProgressRow entry={file} />
          {config.transportMode === "perFile" &&
            file.status === "uploading" && (
              <button
                type="button"
                onClick={() => transport.cancelAttempt(file.id)}
                className="mt-1 text-xs text-muted-foreground underline hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Cancel
              </button>
            )}
          {config.transportMode === "perFile" &&
            (file.status === "error" || file.status === "canceled") && (
              <button
                type="button"
                disabled={transport.perFileBusy}
                onClick={() => transport.retryAttempt(file.id)}
                className="mt-1 text-xs text-primary underline hover:text-primary/80 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Retry
              </button>
            )}
        </div>
      ))}
    </div>
  );
}

/* FileUpload (root)                                                   */

type FileIngestionOptions = {
  config: Pick<
    ReturnType<typeof resolveFileUploadConfig>,
    "disabled" | "effMaxSize" | "effMaxFiles" | "singleMode"
  >;
  accept: string | undefined;
  allocateId: () => string;
  entriesRef: React.RefObject<InternalEntry[]>;
  commit: (
    updater: (prev: InternalEntry[]) => InternalEntry[],
    emit: boolean,
  ) => void;
  onFilesRejected: FileUploadProps["onFilesRejected"];
  setRejections: React.Dispatch<React.SetStateAction<FileRejection[]>>;
  setStatusMessage: React.Dispatch<React.SetStateAction<string>>;
  setPreviewId: React.Dispatch<React.SetStateAction<string | null>>;
};

function commitAdmittedFiles({
  candidates,
  retained,
  accept,
  maxSize,
  maxFiles,
  singleMode,
  announce,
  allocateId,
  commit,
}: {
  candidates: File[];
  retained: File[];
  accept: string | undefined;
  maxSize: number;
  maxFiles: number;
  singleMode: boolean;
  announce: (count: number, rejected: FileRejection[]) => void;
  allocateId: () => string;
  commit: (
    updater: (prev: InternalEntry[]) => InternalEntry[],
    emit: boolean,
  ) => void;
}) {
  const { accepted, rejected } = admitFiles(
    candidates,
    retained,
    accept,
    maxSize,
    maxFiles,
  );

  if (singleMode) {
    ingestSingleFileSelection({
      accepted,
      rejected,
      candidates,
      maxFiles,
      announce,
      allocateId,
      commit,
    });

    return;
  }

  if (accepted.length === 0) {
    announce(0, rejected);

    return;
  }

  announce(accepted.length, rejected);
  commit(
    (prev) => [
      ...prev,
      ...accepted.map((f) => ({
        id: allocateId(),
        file: f,
        status: "idle" as const,
      })),
    ],
    true,
  );
}

function useFileIngestion({
  config: { disabled, effMaxSize, effMaxFiles, singleMode },
  accept,
  allocateId,
  entriesRef,
  commit,
  onFilesRejected,
  setRejections,
  setStatusMessage,
  setPreviewId,
}: FileIngestionOptions) {
  const announce = React.useCallback(
    (acceptedCount: number, rejected: FileRejection[]) => {
      setRejections(rejected);

      if (rejected.length > 0) onFilesRejected?.(rejected);

      const acceptedText =
        acceptedCount === 1 ? "1 file added" : `${acceptedCount} files added`;

      const rejectedCount = rejected.length;

      if (rejectedCount > 0) {
        const rejectedText =
          rejectedCount === 1
            ? "1 file rejected"
            : `${rejectedCount} files rejected`;

        setStatusMessage(`${acceptedText}. ${rejectedText}.`);
      } else {
        setStatusMessage(acceptedCount > 0 ? `${acceptedText}.` : "");
      }
    },
    [onFilesRejected, setRejections, setStatusMessage],
  );

  const ingestFiles = React.useCallback(
    (fileList: FileList | File[] | null) => {
      if (disabled || !fileList) return;
      const candidates = Array.from(fileList);

      if (candidates.length === 0) return;

      commitAdmittedFiles({
        candidates,
        retained: entriesRef.current.map((e) => e.file),
        accept,
        maxSize: effMaxSize,
        maxFiles: effMaxFiles,
        singleMode,
        announce,
        allocateId,
        commit,
      });
    },
    [
      disabled,
      accept,
      effMaxSize,
      effMaxFiles,
      singleMode,
      announce,
      commit,
      entriesRef,
      allocateId,
    ],
  );

  const removeFile = React.useCallback(
    (removeId: string) => {
      const target = entriesRef.current.find((e) => e.id === removeId);
      target?.abortController?.abort();
      commit((prev) => prev.filter((e) => e.id !== removeId), true);
      setRejections((prev) =>
        target
          ? prev.filter((r) => !sameFileIdentity(r.file, target.file))
          : prev,
      );
      setPreviewId((prev) => (prev === removeId ? null : prev));
    },
    [commit, setPreviewId, setRejections, entriesRef],
  );

  return { ingestFiles, removeFile };
}

function useFileDragAndPaste({
  disabled,
  paste,
  ingestFiles,
}: {
  disabled: boolean;
  paste: boolean;
  ingestFiles: (fileList: FileList | File[] | null) => void;
}) {
  const dragDepthRef = React.useRef(0);
  const [isDragging, setIsDragging] = React.useState(false);

  const handleDragEnter = (event: React.DragEvent) => {
    if (disabled || !event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
    dragDepthRef.current += 1;
    setIsDragging(true);
  };

  const handleDragOver = (event: React.DragEvent) => {
    if (disabled || !event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
  };

  const handleDragLeave = (event: React.DragEvent) => {
    if (disabled) return;
    event.preventDefault();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);

    if (dragDepthRef.current === 0) setIsDragging(false);
  };

  const handleDrop = (event: React.DragEvent) => {
    event.preventDefault();
    dragDepthRef.current = 0;
    setIsDragging(false);

    if (!disabled) ingestFiles(event.dataTransfer.files);
  };

  const handlePaste = (event: React.ClipboardEvent) => {
    if (!paste || disabled) return;
    // SAFETY: ClipboardEvent targets inside the uploader are DOM elements.
    const target = event.target as HTMLElement | null;

    if (
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement ||
      target?.isContentEditable
    ) {
      return;
    }

    const clipboardFiles = event.clipboardData?.files;

    if (!clipboardFiles || clipboardFiles.length === 0) return;
    event.preventDefault();
    ingestFiles(clipboardFiles);
  };

  return {
    isDragging,
    handleDragEnter,
    handleDragOver,
    handleDragLeave,
    handleDrop,
    handlePaste,
  };
}

function useFileUploadReset({
  inputRef,
  entriesRef,
  onResetUi,
  defaultValue,
  allocateId,
  controlled,
  onValueChange,
  onFilesChange,
  setUncontrolledEntries,
}: {
  inputRef: React.RefObject<HTMLInputElement | null>;
  entriesRef: React.RefObject<InternalEntry[]>;
  onResetUi: () => void;
  defaultValue: File[] | undefined;
  allocateId: () => string;
  controlled: boolean;
  onValueChange: FileUploadProps["onValueChange"];
  onFilesChange: FileUploadProps["onFilesChange"];
  setUncontrolledEntries: React.Dispatch<React.SetStateAction<InternalEntry[]>>;
}) {
  const defaultValueRef = React.useRef(defaultValue);
  const controlledRef = React.useRef(controlled);
  const onResetUiRef = React.useRef(onResetUi);

  React.useLayoutEffect(() => {
    defaultValueRef.current = defaultValue;
    controlledRef.current = controlled;
    onResetUiRef.current = onResetUi;
  }, [defaultValue, controlled, onResetUi]);

  React.useEffect(() => {
    const form = inputRef.current?.form;

    if (!form) return;

    const handleReset = (event: Event) => {
      // Honor a canceled reset: defer mutation until after dispatch completes.
      if (event.defaultPrevented) return;
      queueMicrotask(() => {
        if (event.defaultPrevented) return;
        entriesRef.current.forEach((e) => e.abortController?.abort());
        onResetUiRef.current();
        const originals = defaultValueRef.current ?? [];

        const makeResetEntries = (): InternalEntry[] =>
          originals.map((f) => ({
            id: allocateId(),
            file: f,
            status: "idle" as const,
          }));

        if (controlledRef.current) {
          // Controlled: propose reset through callbacks; parent value stays truth.
          onValueChange?.(originals);
          onFilesChange?.(makeResetEntries());
        } else {
          const next = makeResetEntries();
          setUncontrolledEntries(next);
          onValueChange?.(originals);
          onFilesChange?.(next.map(toPublicEntry));
        }
      });
    };

    form.addEventListener("reset", handleReset);

    return () => form.removeEventListener("reset", handleReset);
  }, [
    onValueChange,
    onFilesChange,
    setUncontrolledEntries,
    inputRef,
    entriesRef,
    allocateId,
  ]);
}

function resolveBatchButtonLabel(batchBusy: boolean, entries: InternalEntry[]) {
  if (batchBusy) return "Uploading\u2026";

  if (entries.some((e) => e.status === "success")) return "Uploaded";

  return `Upload ${entries.length} file(s)`;
}

function resolveActionBarLabel(
  isPerFile: boolean,
  busy: boolean,
  idleCount: number,
  entries: InternalEntry[],
) {
  if (!isPerFile) return resolveBatchButtonLabel(busy, entries);

  return busy ? "Uploading\u2026" : `Upload ${idleCount} file(s)`;
}

function navigatePreviewFile(
  publicEntries: UploadedFile[],
  previewFileId: string,
  direction: "prev" | "next",
  setPreviewId: React.Dispatch<React.SetStateAction<string | null>>,
) {
  const count = publicEntries.length;

  if (count < 2) return;

  const idx = publicEntries.findIndex((f) => f.id === previewFileId);

  const nextIdx =
    direction === "prev" ? (idx - 1 + count) % count : (idx + 1) % count;

  setPreviewId(publicEntries[nextIdx]?.id ?? null);
}

function resolveFileUploadConfig(props: FileUploadProps) {
  const { multiple, disabled, enablePreview, paste, size } =
    resolveComponentDefaults(props, {
      multiple: false,
      disabled: false,
      enablePreview: true,
      paste: false,
      size: "default",
    });

  const { maxSize: effMaxSize, maxFiles: effMaxFilesRaw } = resolveLimits(
    props.maxSize,
    props.maxFiles,
  );

  const singleMode = !multiple;
  const effMaxFiles = singleMode ? Math.min(effMaxFilesRaw, 1) : effMaxFilesRaw;

  let transportMode: "batch" | "perFile" | "none" = "none";

  if (props.uploadFile !== undefined) {
    transportMode = "perFile";
  } else if (props.onUpload !== undefined) {
    transportMode = "batch";
  }

  return {
    multiple,
    disabled,
    enablePreview,
    paste,
    size,
    effMaxSize,
    singleMode,
    effMaxFiles,
    transportMode,
  };
}

function FileUploadActionBar() {
  const { config, entries, publicEntries, idleCount, transport } =
    useFileUploadInternal();

  if (publicEntries.length === 0 || config.transportMode === "none")
    return null;

  const isPerFile = config.transportMode === "perFile";
  const busy = isPerFile ? transport.perFileBusy : transport.batchBusy;
  const canStart = isPerFile ? idleCount > 0 : entries.length > 0;
  const label = resolveActionBarLabel(isPerFile, busy, idleCount, entries);

  return (
    <Button
      type="button"
      variant="default"
      size="sm"
      disabled={config.disabled || busy || !canStart}
      onClick={isPerFile ? transport.startPerFileRun : transport.runBatchUpload}
      aria-busy={busy || undefined}
      className="transition-[color,background-color,border-color,box-shadow,opacity]"
      data-slot="file-upload-actions"
    >
      {label}
    </Button>
  );
}

function useFileUploadIdsAndRefs(id: string | undefined) {
  const instanceId = `file-upload-${React.useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const serialRef = React.useRef(0);

  const allocateId = React.useCallback(() => {
    serialRef.current += 1;

    return `${instanceId}-${serialRef.current}`;
  }, [instanceId]);

  return {
    pickerId: id ?? `${instanceId}-input`,
    errorsId: `${instanceId}-errors`,
    statusId: `${instanceId}-status`,
    allocateId,
    inputRef: React.useRef<HTMLInputElement>(null),
    chooseButtonRef: React.useRef<HTMLButtonElement>(null),
    openerRef: React.useRef<HTMLElement | null>(null),
    listRef: React.useRef<HTMLDivElement>(null),
  };
}

function resolveFileUploadSummary({
  ariaDescribedby,
  rejections,
  statusMessage,
  errorsId,
  statusId,
  entries,
  disabled,
  batchBusy,
}: {
  ariaDescribedby: string | undefined;
  rejections: FileRejection[];
  statusMessage: string;
  errorsId: string;
  statusId: string;
  entries: InternalEntry[];
  disabled: boolean;
  batchBusy: boolean;
}) {
  const describedBy = [
    ariaDescribedby,
    rejections.length > 0 ? errorsId : undefined,
    statusMessage ? statusId : undefined,
  ]
    .filter(Boolean)
    .join(" ");

  const uploadingCount = entries.filter((e) => e.status === "uploading").length;

  return {
    describedBy,
    publicEntries: entries.map(toPublicEntry),
    idleCount: entries.filter((e) => e.status === "idle").length,
    lockMutations: disabled || batchBusy || uploadingCount > 0,
  };
}

function useFileUploadModel(props: FileUploadProps) {
  const config = resolveFileUploadConfig(props);
  const { allocateId, ...idsAndRefs } = useFileUploadIdsAndRefs(props.id);

  const { controlled, entries, entriesRef, setUncontrolledEntries, commit } =
    useFileUploadEntries({
      value: props.value,
      defaultValue: props.defaultValue,
      onValueChange: props.onValueChange,
      onFilesChange: props.onFilesChange,
      allocateId,
    });

  const [rejections, setRejections] = React.useState<FileRejection[]>([]);
  const [statusMessage, setStatusMessage] = React.useState("");
  const [previewId, setPreviewId] = React.useState<string | null>(null);

  const previewFile = previewId
    ? (entries.find((f) => f.id === previewId) ?? null)
    : null;

  const transport = useFileUploadTransports({
    transportMode: config.transportMode,
    disabled: config.disabled,
    uploadFile: props.uploadFile,
    onUpload: props.onUpload,
    entriesRef,
    commit,
    setStatusMessage,
  });

  const ingestion = useFileIngestion({
    config,
    accept: props.accept,
    allocateId,
    entriesRef,
    commit,
    onFilesRejected: props.onFilesRejected,
    setRejections,
    setStatusMessage,
    setPreviewId,
  });

  const dragPaste = useFileDragAndPaste({
    disabled: config.disabled,
    paste: config.paste,
    ingestFiles: ingestion.ingestFiles,
  });

  useFileUploadReset({
    inputRef: idsAndRefs.inputRef,
    entriesRef,
    onResetUi: () => {
      setPreviewId(null);
      setRejections([]);
      setStatusMessage("");
      transport.setBatchBusy(false);
      transport.setPerFileBusy(false);
    },
    defaultValue: props.defaultValue,
    allocateId,
    controlled,
    onValueChange: props.onValueChange,
    onFilesChange: props.onFilesChange,
    setUncontrolledEntries,
  });

  return {
    config,
    ...idsAndRefs,
    entries,
    rejections,
    setRejections,
    statusMessage,
    previewId,
    previewFile,
    setPreviewId,
    transport,
    ingestion,
    dragPaste,
  };
}

function FileUploadImpl(props: FileUploadProps) {
  const model = useFileUploadModel(props);

  const summary = resolveFileUploadSummary({
    ariaDescribedby: props["aria-describedby"],
    rejections: model.rejections,
    statusMessage: model.statusMessage,
    errorsId: model.errorsId,
    statusId: model.statusId,
    entries: model.entries,
    disabled: model.config.disabled,
    batchBusy: model.transport.batchBusy,
  });

  const {
    pickerId,
    statusId,
    statusMessage,
    previewId,
    previewFile,
    setPreviewId,
    openerRef,
    dragPaste,
  } = model;

  // Previewed file removed externally: close rather than silently reselect.
  React.useEffect(() => {
    if (previewId !== null && !previewFile) setPreviewId(null);
  }, [previewId, previewFile, setPreviewId]);

  return (
    <FileUploadInternalContext.Provider value={{ ...model, ...summary, props }}>
      <div
        data-slot="file-upload"
        className={cn("space-y-3", props.className)}
        onPaste={dragPaste.handlePaste}
      >
        <FileUploadDropzone />
        <FileUploadErrors />
        <output
          data-slot="file-upload-status"
          id={statusId}
          aria-live="polite"
          htmlFor={pickerId}
          className={cn(
            "text-xs text-muted-foreground",
            !statusMessage && "sr-only",
          )}
        >
          {statusMessage || "No file activity."}
        </output>
        <FileUploadList />
        <FileUploadActionBar />
        {previewFile && (
          <PreviewDialogContent
            file={previewFile}
            files={summary.publicEntries}
            onClose={() => setPreviewId(null)}
            onNavigate={(direction) =>
              navigatePreviewFile(
                summary.publicEntries,
                previewFile.id,
                direction,
                setPreviewId,
              )
            }
            openerRef={openerRef}
          />
        )}
      </div>
    </FileUploadInternalContext.Provider>
  );
}

function FileUpload(props: FileUploadProps) {
  // Runtime guard for untyped callers supplying both transports.
  if (props.uploadFile !== undefined && props.onUpload !== undefined) {
    throw new Error(
      "FileUpload accepts either onUpload or uploadFile, not both.",
    );
  }

  return <FileUploadImpl {...props} />;
}

/* KiraFileUpload (labelled composition)                               */

export type KiraFileUploadProps = FileUploadProps & {
  label?: string;
  description?: string;
};

function KiraFileUpload({
  label = "Attachments",
  description,
  id,
  "aria-describedby": ariaDescribedby,
  ...props
}: KiraFileUploadProps) {
  const generatedId = `kira-file-upload-${React.useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const pickerId = id ?? generatedId;
  const descriptionId = description ? `${pickerId}-description` : undefined;

  const describedBy = [ariaDescribedby, descriptionId]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="space-y-1.5" data-slot="file-upload-field">
      <label htmlFor={pickerId} className="text-sm font-medium">
        {label}
      </label>
      <FileUpload
        id={pickerId}
        aria-describedby={describedBy || undefined}
        {...props}
      />
      {description ? (
        <p
          id={descriptionId}
          data-slot="file-upload-description"
          className="text-xs text-muted-foreground"
        >
          {description}
        </p>
      ) : null}
    </div>
  );
}

export { FileUpload, FilePreview, fileUploadVariants, KiraFileUpload };
