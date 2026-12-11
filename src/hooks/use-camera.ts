import {
  useCallback,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type {
  CameraConstraints,
  CameraError,
  CameraErrorCode,
  CameraFacingMode,
  CameraGestureState,
  CameraStatus,
  CameraTimerDuration,
  CameraVoiceCommand,
  CaptureResult,
  MediaDeviceInfo,
  Point,
} from "@/lib/camera/types";
import {
  DEFAULT_CAPTURE_FORMAT,
  DEFAULT_CAPTURE_QUALITY,
  GESTURE_CONFIG,
  HARDWARE_RELEASE_DELAY_MS,
  KEYBOARD_SHORTCUTS,
  MEDIA_RETRY_BASE_DELAY_MS,
  MEDIA_RETRY_MAX_ATTEMPTS,
  VOICE_COMMANDS,
} from "@/lib/camera/constants";
import {
  dataUrlToBlob,
  delay,
  getSupportedVideoCodec,
  isMediaDevicesSupported,
  isTorchSupported,
  toggleTorch,
  triggerHaptic,
} from "@/lib/camera/utils";

interface CameraFocusConstraintSet extends MediaTrackConstraintSet {
  focusMode?: "single-shot";
  pointsOfInterest?: Point[];
}

interface SpeechResultEvent {
  resultIndex: number;
  results: ArrayLike<
    ArrayLike<{ transcript: string; confidence: number }> & { isFinal: boolean }
  >;
}

interface CameraSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechResultEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  abort: () => void;
}

interface RecordingSession {
  recorder: MediaRecorder;
  chunks: Blob[];
  result: Promise<Blob | null>;
  finish: (blob: Blob | null) => void;
}

interface CameraStreamOverride {
  facingMode?: CameraFacingMode;
  deviceId?: string | null;
}

interface CameraStartupSession {
  current: () => boolean;
  controller: AbortController;
  request: number;
}

interface CameraPointerSession {
  pointers: Map<number, Point>;
  origin: Point | null;
  moved: boolean;
  distance: number;
  initialZoom: number;
  lastTap: number;
  gesture: CameraGestureState["gestureType"];
}

interface RecognizedCameraCommand {
  command: CameraVoiceCommand;
  phrase: string;
  confidence: number;
}

interface CameraRefs {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  gestureContainerRef: React.RefObject<HTMLDivElement | null>;
  streamRef: React.RefObject<MediaStream | null>;
  mountedRef: React.RefObject<boolean>;
  requestRef: React.RefObject<number>;
  startupRef: React.RefObject<Promise<void> | null>;
  startupAbortRef: React.RefObject<AbortController | null>;
  recordingRef: React.RefObject<RecordingSession | null>;
  timerRef: React.RefObject<ReturnType<typeof setInterval> | null>;
  captureFeedbackRef: React.RefObject<ReturnType<typeof setTimeout> | null>;
  focusTimerRef: React.RefObject<ReturnType<typeof setTimeout> | null>;
  recognitionRef: React.RefObject<CameraSpeechRecognition | null>;
  zoomRef: React.RefObject<number>;
  facingRef: React.RefObject<CameraFacingMode>;
  visibilityPausedRef: React.RefObject<boolean>;
  recordingVisibilityPausedRef: React.RefObject<boolean>;
}

interface CameraSetters {
  setStream: React.Dispatch<React.SetStateAction<MediaStream | null>>;
  setStatus: React.Dispatch<React.SetStateAction<CameraStatus>>;
  setError: React.Dispatch<React.SetStateAction<CameraError | null>>;
  setDevices: React.Dispatch<React.SetStateAction<MediaDeviceInfo[]>>;
  setActiveDeviceId: React.Dispatch<React.SetStateAction<string | null>>;
  setFacingMode: React.Dispatch<React.SetStateAction<CameraFacingMode>>;
  setIsRecording: React.Dispatch<React.SetStateAction<boolean>>;
  setIsPaused: React.Dispatch<React.SetStateAction<boolean>>;
  setIsRetrying: React.Dispatch<React.SetStateAction<boolean>>;
  setIsFlashSupported: React.Dispatch<React.SetStateAction<boolean>>;
  setIsFlashOn: React.Dispatch<React.SetStateAction<boolean>>;
  setZoomState: React.Dispatch<React.SetStateAction<number>>;
  setFocusPoint: React.Dispatch<React.SetStateAction<Point | null>>;
  setIsFocusing: React.Dispatch<React.SetStateAction<boolean>>;
  setIsFocusSupported: React.Dispatch<React.SetStateAction<boolean>>;
  setTimerRemaining: React.Dispatch<React.SetStateAction<number>>;
  setIsTimerActive: React.Dispatch<React.SetStateAction<boolean>>;
  setIsVoiceListening: React.Dispatch<React.SetStateAction<boolean>>;
  setLastVoiceCommand: React.Dispatch<
    React.SetStateAction<CameraVoiceCommand | null>
  >;
  setPermissionState: React.Dispatch<
    React.SetStateAction<UseCameraReturn["permissionState"]>
  >;
}

interface CameraConfig {
  facingMode: CameraFacingMode;
  constraints: CameraConstraints | undefined;
  autoStart: boolean;
  enableKeyboardShortcuts: boolean;
  enableHaptics: boolean;
  enableGestures: boolean;
  enableVoiceControl: boolean;
  captureQuality: number;
  captureFormat: "image/jpeg" | "image/png" | "image/webp";
  mirrorCapture: boolean;
  minZoom: number;
  maxZoom: number;
  gestureOptions: UseCameraOptions["gestureOptions"];
  voiceOptions: UseCameraOptions["voiceOptions"];
  onCapture: UseCameraOptions["onCapture"];
  onError: UseCameraOptions["onError"];
  onStatusChange: UseCameraOptions["onStatusChange"];
  onVoiceCommand: UseCameraOptions["onVoiceCommand"];
  onGestureStart: UseCameraOptions["onGestureStart"];
  onGestureEnd: UseCameraOptions["onGestureEnd"];
}

export interface UseCameraOptions {
  facingMode?: CameraFacingMode;
  constraints?: CameraConstraints;
  autoStart?: boolean;
  enableKeyboardShortcuts?: boolean;
  enableHaptics?: boolean;
  enableGestures?: boolean;
  enableVoiceControl?: boolean;
  captureQuality?: number;
  captureFormat?: "image/jpeg" | "image/png" | "image/webp";
  mirrorCapture?: boolean;
  gestureOptions?: {
    enablePinchToZoom?: boolean;
    enableTapToFocus?: boolean;
    enableDoubleTapToCapture?: boolean;
    enableSwipeToSwitch?: boolean;
    zoomSensitivity?: number;
    minZoom?: number;
    maxZoom?: number;
  };
  voiceOptions?: {
    language?: string;
    confidenceThreshold?: number;
    continuous?: boolean;
  };
  onCapture?: (result: CaptureResult) => void;
  onError?: (error: CameraError) => void;
  onStatusChange?: (status: CameraStatus) => void;
  onVoiceCommand?: (
    command: CameraVoiceCommand,
    phrase: string,
    confidence: number,
  ) => void;
  onGestureStart?: (type: CameraGestureState["gestureType"]) => void;
  onGestureEnd?: (type: CameraGestureState["gestureType"]) => void;
}

export interface UseCameraReturn {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  gestureContainerRef: React.RefObject<HTMLDivElement | null>;
  stream: MediaStream | null;
  status: CameraStatus;
  error: CameraError | null;
  devices: MediaDeviceInfo[];
  activeDeviceId: string | null;
  facingMode: CameraFacingMode;
  isRecording: boolean;
  isPaused: boolean;
  isRetrying: boolean;
  isFlashSupported: boolean;
  isFlashOn: boolean;
  zoom: number;
  minZoom: number;
  maxZoom: number;
  focusPoint: Point | null;
  isFocusing: boolean;
  isFocusSupported: boolean;
  timerDuration: CameraTimerDuration;
  timerRemaining: number;
  isTimerActive: boolean;
  isVoiceListening: boolean;
  isVoiceSupported: boolean;
  lastVoiceCommand: CameraVoiceCommand | null;
  permissionState: "granted" | "denied" | "prompt" | "unknown";
  start: () => Promise<void>;
  stop: () => Promise<void>;
  capture: () => CaptureResult | null;
  startRecording: () => void;
  stopRecording: () => Promise<Blob | null>;
  pauseRecording: () => void;
  resumeRecording: () => void;
  switchCamera: () => Promise<void>;
  switchDevice: (deviceId: string) => Promise<void>;
  toggleFlash: () => Promise<void>;
  requestPermission: () => Promise<boolean>;
  refreshDevices: () => Promise<void>;
  setZoom: (zoom: number) => void;
  zoomIn: (step?: number) => void;
  zoomOut: (step?: number) => void;
  resetZoom: () => void;
  focusAt: (point: Point) => void;
  unlockFocus: () => void;
  setTimerDuration: (duration: CameraTimerDuration) => void;
  startTimer: () => void;
  cancelTimer: () => void;
  startVoiceListening: (
    language?: string,
    onCommand?: UseCameraOptions["onVoiceCommand"],
  ) => void;
  stopVoiceListening: () => void;
  toggleVoiceListening: () => void;
}

function speechConstructor() {
  if (typeof window === "undefined") return undefined;

  // SAFETY: optional browser constructors are feature-detected before use.
  const browser = window as Window & {
    SpeechRecognition?: new () => CameraSpeechRecognition;
    webkitSpeechRecognition?: new () => CameraSpeechRecognition;
  };

  return browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
}

export function getShortcutHint(
  action: keyof typeof KEYBOARD_SHORTCUTS,
): string {
  const key = KEYBOARD_SHORTCUTS[action];

  if (key === " ") return "Space";

  if (key === "Escape") return "Esc";

  return key.toUpperCase();
}

function resolveZoomBounds(gestureOptions: UseCameraOptions["gestureOptions"]) {
  const requestedMin = gestureOptions?.minZoom ?? 1;
  const requestedMax = gestureOptions?.maxZoom ?? 4;
  const minZoom = Math.max(1, Number.isFinite(requestedMin) ? requestedMin : 1);

  const maxZoom = Math.max(
    minZoom,
    Number.isFinite(requestedMax) ? requestedMax : 4,
  );

  return { minZoom, maxZoom };
}

function resolveCameraConfig(options: UseCameraOptions): CameraConfig {
  const { minZoom, maxZoom } = resolveZoomBounds(options.gestureOptions);

  return {
    facingMode: options.facingMode ?? "user",
    constraints: options.constraints,
    autoStart: options.autoStart ?? false,
    enableKeyboardShortcuts: options.enableKeyboardShortcuts ?? false,
    enableHaptics: options.enableHaptics ?? true,
    enableGestures: options.enableGestures ?? false,
    enableVoiceControl: options.enableVoiceControl ?? false,
    captureQuality: options.captureQuality ?? DEFAULT_CAPTURE_QUALITY,
    captureFormat: options.captureFormat ?? DEFAULT_CAPTURE_FORMAT,
    mirrorCapture: options.mirrorCapture ?? false,
    minZoom,
    maxZoom,
    gestureOptions: options.gestureOptions,
    voiceOptions: options.voiceOptions,
    onCapture: options.onCapture,
    onError: options.onError,
    onStatusChange: options.onStatusChange,
    onVoiceCommand: options.onVoiceCommand,
    onGestureStart: options.onGestureStart,
    onGestureEnd: options.onGestureEnd,
  };
}

function cameraVideoConstraints(
  facing: CameraFacingMode,
  device: string | null,
  constraints: CameraConstraints | undefined,
): MediaTrackConstraints {
  const video: MediaTrackConstraints = { facingMode: { ideal: facing } };

  if (device) video.deviceId = { exact: device };

  if (constraints?.width) video.width = { ideal: constraints.width };

  if (constraints?.height) video.height = { ideal: constraints.height };

  if (constraints?.aspectRatio)
    video.aspectRatio = { ideal: constraints.aspectRatio };

  if (constraints?.frameRate)
    video.frameRate = { ideal: constraints.frameRate };

  return video;
}

async function acquireCameraStream(
  video: MediaTrackConstraints,
  current: () => boolean,
  setRetrying: CameraSetters["setIsRetrying"],
): Promise<MediaStream | null> {
  for (let attempt = 0; attempt < MEDIA_RETRY_MAX_ATTEMPTS; attempt++) {
    if (!current()) return null;

    try {
      return await navigator.mediaDevices.getUserMedia({ video, audio: false });
    } catch (cause) {
      if (!current()) return null;

      if (!(cause instanceof DOMException)) throw cause;

      if (
        cause.name !== "NotReadableError" ||
        attempt + 1 >= MEDIA_RETRY_MAX_ATTEMPTS
      )
        throw cause;
      setRetrying(true);
      await delay(MEDIA_RETRY_BASE_DELAY_MS * 2 ** attempt);
    }
  }

  return null;
}

function waitForCameraPreview(
  element: HTMLVideoElement,
  signal: AbortSignal,
): Promise<void> {
  if (element.readyState >= 2 && element.videoWidth > 0)
    return Promise.resolve();

  return new Promise<void>((resolve, reject) => {
    let timeout: ReturnType<typeof setTimeout>;

    const cleanup = () => {
      clearTimeout(timeout);
      element.removeEventListener("loadeddata", loaded);
      element.removeEventListener("error", failed);
      signal.removeEventListener("abort", aborted);
    };

    const loaded = () => {
      cleanup();
      resolve();
    };

    const failed = () => {
      cleanup();
      reject(new Error("The camera preview could not load."));
    };

    const aborted = () => {
      cleanup();
      resolve();
    };

    timeout = setTimeout(failed, 10_000);
    element.addEventListener("loadeddata", loaded, { once: true });
    element.addEventListener("error", failed, { once: true });
    signal.addEventListener("abort", aborted, { once: true });
  });
}

async function attachCameraPreview(
  element: HTMLVideoElement | null,
  stream: MediaStream,
  session: CameraStartupSession,
) {
  if (!element) return;
  element.srcObject = stream;
  await waitForCameraPreview(element, session.controller.signal);

  if (session.current()) await element.play();
}

interface StartStreamContext {
  refs: CameraRefs;
  setters: CameraSetters;
  activeDeviceId: string | null;
  constraints: CameraConstraints | undefined;
  createError: (
    code: CameraErrorCode,
    message: string,
    suggestion?: string,
  ) => void;
  stop: () => Promise<void>;
  refreshDevices: () => Promise<void>;
}

function publishCameraStream(
  context: StartStreamContext,
  session: CameraStartupSession,
  acquired: MediaStream,
  facing: CameraFacingMode,
  device: string | null,
) {
  const { refs, setters } = context;
  const track = acquired.getVideoTracks()[0];

  if (!track) throw new Error("The camera returned no video track.");
  refs.streamRef.current = acquired;
  refs.facingRef.current = facing;
  refs.visibilityPausedRef.current = false;
  setters.setFacingMode(facing);
  setters.setStream(acquired);
  setters.setPermissionState("granted");
  setters.setActiveDeviceId(track.getSettings().deviceId ?? device ?? null);
  setters.setIsFlashSupported(isTorchSupported(track));

  // SAFETY: focusMode is an optional capability outside older DOM typings.
  const capabilities = (track.getCapabilities?.() ??
    {}) as MediaTrackCapabilities & { focusMode?: string[] };

  setters.setIsFocusSupported(
    capabilities.focusMode?.includes("single-shot") ?? false,
  );
  setters.setIsRetrying(false);
  setters.setStatus("initializing");
  track.addEventListener(
    "ended",
    () => {
      if (!session.current()) return;
      void context.stop();
      context.createError(
        "DEVICE_NOT_FOUND",
        "The camera disconnected.",
        "Reconnect it and start the camera again.",
      );
      setters.setStatus("error");
    },
    { once: true },
  );
}

function finishCameraStartup(context: StartStreamContext, stream: MediaStream) {
  if (document.hidden) {
    stream.getVideoTracks().forEach((track) => {
      track.enabled = false;
    });
    context.refs.visibilityPausedRef.current = true;
    context.setters.setIsPaused(true);
    context.setters.setStatus("paused");
  } else {
    context.setters.setStatus("ready");
  }

  void context.refreshDevices();
}

function reportCameraStartupFailure(
  context: StartStreamContext,
  cause: Error | null,
) {
  const name = cause instanceof DOMException ? cause.name : "";

  if (name === "NotAllowedError" || name === "SecurityError") {
    context.setters.setPermissionState("denied");
    context.createError(
      "PERMISSION_DENIED",
      "Camera access was denied.",
      "Allow camera access in browser settings, or choose an image.",
    );
    context.setters.setStatus("permission-denied");

    return;
  }

  if (name === "NotFoundError") {
    context.createError(
      "DEVICE_NOT_FOUND",
      "No camera was found.",
      "Connect a camera or choose an image.",
    );
  } else if (name === "NotReadableError" || name === "AbortError") {
    context.createError(
      "DEVICE_IN_USE",
      "The camera is busy or unavailable.",
      "Close other camera apps and try again.",
    );
  } else {
    context.createError(
      name === "OverconstrainedError"
        ? "CONSTRAINT_NOT_SATISFIED"
        : "UNKNOWN_ERROR",
      cause?.message ?? "The camera could not start.",
      "Try another camera or choose an image.",
    );
  }

  context.setters.setStatus("error");
}

async function completeCameraStartup(
  context: StartStreamContext,
  session: CameraStartupSession,
  acquired: MediaStream,
  facing: CameraFacingMode,
  device: string | null,
) {
  if (!session.current()) {
    acquired.getTracks().forEach((track) => track.stop());

    return;
  }

  publishCameraStream(context, session, acquired, facing, device);
  await attachCameraPreview(context.refs.videoRef.current, acquired, session);

  if (session.current()) finishCameraStartup(context, acquired);
}

function cameraStreamTarget(
  context: StartStreamContext,
  override?: CameraStreamOverride,
) {
  return {
    facing: override?.facingMode ?? context.refs.facingRef.current,
    device:
      override?.deviceId === undefined
        ? context.activeDeviceId
        : override.deviceId,
  };
}

function cleanupFailedStartup(
  context: StartStreamContext,
  session: CameraStartupSession,
  acquired: MediaStream | null,
  cause: Error | null,
) {
  acquired?.getTracks().forEach((track) => track.stop());

  if (!session.current()) return;
  context.refs.streamRef.current = null;

  if (context.refs.videoRef.current)
    context.refs.videoRef.current.srcObject = null;
  context.setters.setStream(null);
  context.setters.setIsRetrying(false);
  reportCameraStartupFailure(context, cause);
}

async function initializeCameraStream(
  context: StartStreamContext,
  session: CameraStartupSession,
  override?: CameraStreamOverride,
) {
  if (!session.current()) return;

  if (!isMediaDevicesSupported()) {
    context.createError(
      "DEVICE_NOT_FOUND",
      "Live camera access is unavailable.",
      "Use HTTPS or choose an image from your device.",
    );
    context.setters.setStatus("error");

    return;
  }

  context.setters.setStatus("requesting-permission");
  context.setters.setError(null);
  context.setters.setIsRetrying(false);
  const { facing, device } = cameraStreamTarget(context, override);
  let acquired: MediaStream | null = null;

  try {
    acquired = await acquireCameraStream(
      cameraVideoConstraints(facing, device, context.constraints),
      session.current,
      context.setters.setIsRetrying,
    );

    if (!acquired) return;
    await completeCameraStartup(context, session, acquired, facing, device);
  } catch (cause) {
    cleanupFailedStartup(
      context,
      session,
      acquired,
      cause instanceof Error ? cause : null,
    );
  }
}

function startCameraStream(
  context: StartStreamContext,
  override?: CameraStreamOverride,
): Promise<void> {
  const { refs } = context;

  if (refs.startupRef.current) return refs.startupRef.current;

  if (refs.streamRef.current?.active) return Promise.resolve();
  const request = ++refs.requestRef.current;
  const controller = new AbortController();
  refs.startupAbortRef.current = controller;

  const current = () =>
    refs.mountedRef.current &&
    request === refs.requestRef.current &&
    !controller.signal.aborted;

  const promise = initializeCameraStream(
    context,
    { current, controller, request },
    override,
  ).finally(() => {
    if (request === refs.requestRef.current) {
      refs.startupRef.current = null;
      refs.startupAbortRef.current = null;
    }
  });

  refs.startupRef.current = promise;

  return promise;
}

interface StopStreamContext {
  refs: CameraRefs;
  setters: CameraSetters;
  cancelTimer: () => void;
  stopVoiceListening: () => void;
  stopRecording: () => Promise<Blob | null>;
}

async function stopCameraStream({
  refs,
  setters,
  cancelTimer,
  stopVoiceListening,
  stopRecording,
}: StopStreamContext): Promise<void> {
  const request = ++refs.requestRef.current;
  refs.startupAbortRef.current?.abort();
  refs.startupAbortRef.current = null;
  refs.startupRef.current = null;
  cancelTimer();
  stopVoiceListening();

  if (refs.focusTimerRef.current) clearTimeout(refs.focusTimerRef.current);

  if (refs.captureFeedbackRef.current)
    clearTimeout(refs.captureFeedbackRef.current);
  refs.focusTimerRef.current = null;
  refs.captureFeedbackRef.current = null;
  const mediaStream = refs.streamRef.current;
  refs.streamRef.current = null;
  const recording = stopRecording();
  mediaStream?.getTracks().forEach((track) => track.stop());

  if (refs.videoRef.current) refs.videoRef.current.srcObject = null;
  refs.visibilityPausedRef.current = false;
  refs.recordingVisibilityPausedRef.current = false;

  if (refs.mountedRef.current && request === refs.requestRef.current) {
    setters.setStream(null);
    setters.setStatus("idle");
    setters.setIsPaused(false);
    setters.setIsRetrying(false);
    setters.setIsFlashOn(false);
    setters.setIsFlashSupported(false);
    setters.setIsFocusSupported(false);
    setters.setFocusPoint(null);
    setters.setIsFocusing(false);
    setters.setIsRecording(false);
  }

  await recording;
}

function cameraFrameReady(
  element: HTMLVideoElement | null,
  stream: MediaStream | null,
  paused: boolean,
): element is HTMLVideoElement {
  return (
    !!stream?.active &&
    !!element &&
    element.readyState >= 2 &&
    element.videoWidth > 0 &&
    element.videoHeight > 0 &&
    !document.hidden &&
    !paused
  );
}

function drawCameraFrame(
  element: HTMLVideoElement,
  zoom: number,
  mirror: boolean,
): HTMLCanvasElement | null {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(element.videoWidth / zoom));
  canvas.height = Math.max(1, Math.round(element.videoHeight / zoom));
  const drawing = canvas.getContext("2d");

  if (!drawing) return null;

  if (mirror) {
    drawing.translate(canvas.width, 0);
    drawing.scale(-1, 1);
  }

  drawing.drawImage(
    element,
    (element.videoWidth - canvas.width) / 2,
    (element.videoHeight - canvas.height) / 2,
    canvas.width,
    canvas.height,
    0,
    0,
    canvas.width,
    canvas.height,
  );

  return canvas;
}

interface CaptureFrameContext {
  refs: CameraRefs;
  setters: CameraSetters;
  mirrorCapture: boolean;
  captureFormat: CameraConfig["captureFormat"];
  captureQuality: number;
  enableHaptics: boolean;
  onCapture: UseCameraOptions["onCapture"];
  createError: StartStreamContext["createError"];
}

function scheduleCaptureFeedback(
  refs: CameraRefs,
  setters: CameraSetters,
  enableHaptics: boolean,
) {
  if (enableHaptics) triggerHaptic(50);
  setters.setStatus("capturing");

  if (refs.captureFeedbackRef.current)
    clearTimeout(refs.captureFeedbackRef.current);
  const request = refs.requestRef.current;
  refs.captureFeedbackRef.current = setTimeout(() => {
    if (
      refs.mountedRef.current &&
      request === refs.requestRef.current &&
      refs.streamRef.current &&
      !document.hidden &&
      !refs.visibilityPausedRef.current
    )
      setters.setStatus("ready");
  }, 150);
}

function captureCameraFrame(
  context: CaptureFrameContext,
): CaptureResult | null {
  const { refs, setters } = context;
  const element = refs.videoRef.current;

  if (
    !cameraFrameReady(
      element,
      refs.streamRef.current,
      refs.visibilityPausedRef.current,
    )
  )
    return null;

  const canvas = drawCameraFrame(
    element,
    refs.zoomRef.current,
    context.mirrorCapture,
  );

  if (!canvas) return null;

  try {
    const blob = dataUrlToBlob(
      canvas.toDataURL(
        context.captureFormat,
        Math.max(0, Math.min(1, context.captureQuality)),
      ),
    );

    const type = blob.type;

    if (type !== "image/jpeg" && type !== "image/png" && type !== "image/webp")
      throw new Error("The browser produced an unsupported photo format.");

    const result: CaptureResult = {
      blob,
      url: URL.createObjectURL(blob),
      type,
      timestamp: Date.now(),
      width: canvas.width,
      height: canvas.height,
    };

    scheduleCaptureFeedback(refs, setters, context.enableHaptics);
    // Caller owns result.url and revokes it when its preview is no longer used.
    context.onCapture?.(result);

    return result;
  } catch (cause) {
    context.createError(
      "UNKNOWN_ERROR",
      cause instanceof Error
        ? cause.message
        : "The photo could not be captured.",
    );

    return null;
  }
}

interface RecordingContext {
  refs: CameraRefs;
  setters: CameraSetters;
  createError: StartStreamContext["createError"];
}

function beginCameraRecording({
  refs,
  setters,
  createError,
}: RecordingContext): void {
  if (
    !refs.streamRef.current?.active ||
    refs.recordingRef.current ||
    document.hidden
  )
    return;

  if (typeof MediaRecorder === "undefined") {
    createError(
      "UNKNOWN_ERROR",
      "Video recording is unavailable in this browser.",
    );

    return;
  }

  try {
    const mimeType = getSupportedVideoCodec();

    const recorder = new MediaRecorder(
      refs.streamRef.current,
      mimeType ? { mimeType } : undefined,
    );

    let finish!: (blob: Blob | null) => void;

    const result = new Promise<Blob | null>((resolve) => {
      finish = resolve;
    });

    const session: RecordingSession = {
      recorder,
      chunks: [],
      result,
      finish,
    };

    refs.recordingRef.current = session;
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) session.chunks.push(event.data);
    };

    recorder.onstop = () => {
      const blob = session.chunks.length
        ? new Blob(session.chunks, {
            type: recorder.mimeType || session.chunks[0].type,
          })
        : null;

      session.chunks = [];

      if (refs.recordingRef.current === session) {
        refs.recordingRef.current = null;

        if (refs.mountedRef.current) {
          setters.setIsRecording(false);
          setters.setIsPaused(false);
        }
      }

      session.finish(blob);
    };

    recorder.onerror = () => {
      session.finish(null);

      if (refs.recordingRef.current === session) {
        refs.recordingRef.current = null;

        if (refs.mountedRef.current) {
          setters.setIsRecording(false);
          setters.setIsPaused(false);
          createError("UNKNOWN_ERROR", "The recording failed. Try again.");
        }
      }
    };

    recorder.start(1000);
    setters.setIsRecording(true);
    setters.setIsPaused(false);
  } catch (cause) {
    refs.recordingRef.current = null;
    createError(
      "UNKNOWN_ERROR",
      cause instanceof Error ? cause.message : "Recording could not start.",
    );
  }
}

interface FocusContext {
  refs: CameraRefs;
  setters: CameraSetters;
  isFocusSupported: boolean;
}

function focusCameraAt(
  { refs, setters, isFocusSupported }: FocusContext,
  point: Point,
): void {
  const track = refs.streamRef.current?.getVideoTracks()[0];

  if (
    !track ||
    !isFocusSupported ||
    !Number.isFinite(point.x) ||
    !Number.isFinite(point.y)
  )
    return;

  const next = {
    x: Math.max(0, Math.min(1, point.x)),
    y: Math.max(0, Math.min(1, point.y)),
  };

  const request = refs.requestRef.current;

  const focusSettings: CameraFocusConstraintSet = {
    focusMode: "single-shot",
    pointsOfInterest: [next],
  };

  void track
    .applyConstraints({ advanced: [focusSettings] })
    .then(() => {
      if (!refs.mountedRef.current || request !== refs.requestRef.current)
        return;
      setters.setFocusPoint(next);
      setters.setIsFocusing(true);

      if (refs.focusTimerRef.current) clearTimeout(refs.focusTimerRef.current);
      refs.focusTimerRef.current = setTimeout(() => {
        if (refs.mountedRef.current && request === refs.requestRef.current)
          setters.setIsFocusing(false);
      }, GESTURE_CONFIG.tapToFocus.lockDuration);
    })
    .catch(() => {
      if (refs.mountedRef.current && request === refs.requestRef.current)
        setters.setIsFocusSupported(false);
    });
}

interface VoiceContext {
  refs: CameraRefs;
  setters: CameraSetters;
  voiceOptions: UseCameraOptions["voiceOptions"];
  enableVoiceControl: boolean;
  onVoiceCommand: UseCameraOptions["onVoiceCommand"];
  capture: () => CaptureResult | null;
  startRecording: () => void;
  stopRecording: () => Promise<Blob | null>;
  switchCamera: () => Promise<void>;
  zoomIn: (step?: number) => void;
  zoomOut: (step?: number) => void;
  toggleFlash: () => Promise<void>;
  startTimer: () => void;
  stopVoiceListening: () => void;
  createError: StartStreamContext["createError"];
}

function recognizedCameraCommand(
  event: SpeechResultEvent,
  threshold: number,
): RecognizedCameraCommand | null {
  const result = event.results[event.resultIndex];

  if (!result?.isFinal) return null;
  const spoken = result[0];

  if (!spoken || spoken.confidence < threshold) return null;
  const phrase = spoken.transcript.trim().toLowerCase();

  const matched = Object.entries(VOICE_COMMANDS).find(([, phrases]) =>
    phrases.some((candidate) => candidate === phrase),
  );

  if (!matched) return null;

  // SAFETY: keys originate in the CameraVoiceCommand configuration.
  return {
    command: matched[0] as CameraVoiceCommand,
    phrase,
    confidence: spoken.confidence,
  };
}

function dispatchCameraCommand(
  context: VoiceContext,
  command: CameraVoiceCommand,
) {
  const actions = {
    capture: () => {
      context.capture();
    },
    record: context.startRecording,
    stop: () => {
      void context.stopRecording();
    },
    switch: () => {
      void context.switchCamera();
    },
    zoomIn: () => context.zoomIn(),
    zoomOut: () => context.zoomOut(),
    flash: () => {
      void context.toggleFlash();
    },
    timer: context.startTimer,
  } satisfies Record<CameraVoiceCommand, () => void>;

  actions[command]();
}

function acceptCameraSpeech(
  context: VoiceContext,
  recognition: CameraSpeechRecognition,
  event: SpeechResultEvent,
  overrideCommand?: UseCameraOptions["onVoiceCommand"],
) {
  const { refs, setters } = context;

  if (
    !refs.mountedRef.current ||
    refs.recognitionRef.current !== recognition ||
    document.hidden
  )
    return;

  const recognized = recognizedCameraCommand(
    event,
    context.voiceOptions?.confidenceThreshold ?? 0.5,
  );

  if (!recognized) return;
  const { command, phrase, confidence } = recognized;
  setters.setLastVoiceCommand(command);
  context.onVoiceCommand?.(command, phrase, confidence);
  overrideCommand?.(command, phrase, confidence);
  dispatchCameraCommand(context, command);
}

function configureCameraRecognition(
  recognition: CameraSpeechRecognition,
  options: UseCameraOptions["voiceOptions"],
  requestedLanguage?: string,
) {
  recognition.lang = requestedLanguage ?? options?.language ?? "en-US";
  recognition.continuous = options?.continuous ?? false;
  recognition.interimResults = false;
}

function listenForCameraCommands(
  getContext: () => VoiceContext,
  requestedLanguage?: string,
  overrideCommand?: UseCameraOptions["onVoiceCommand"],
): void {
  const Constructor = speechConstructor();
  const initial = getContext();
  const { refs, setters } = initial;

  if (
    !Constructor ||
    (!initial.enableVoiceControl && requestedLanguage === undefined) ||
    refs.recognitionRef.current ||
    !refs.streamRef.current?.active
  )
    return;

  const recognition = new Constructor();
  refs.recognitionRef.current = recognition;
  configureCameraRecognition(
    recognition,
    initial.voiceOptions,
    requestedLanguage,
  );
  recognition.onresult = (event) =>
    acceptCameraSpeech(getContext(), recognition, event, overrideCommand);

  recognition.onend = () => {
    if (refs.recognitionRef.current !== recognition) return;
    refs.recognitionRef.current = null;

    if (refs.mountedRef.current) setters.setIsVoiceListening(false);
  };

  recognition.onerror = (event) => {
    if (refs.recognitionRef.current !== recognition) return;
    const latest = getContext();
    latest.stopVoiceListening();

    if (event.error !== "aborted")
      latest.createError(
        "UNKNOWN_ERROR",
        "Voice control could not start.",
        "Allow microphone access or use the camera buttons.",
      );
  };

  try {
    recognition.start();
    setters.setIsVoiceListening(true);
  } catch {
    initial.stopVoiceListening();
    initial.createError(
      "UNKNOWN_ERROR",
      "Voice control is unavailable. Use the camera buttons.",
    );
  }
}

interface KeyboardBindingContext {
  enableKeyboardShortcuts: boolean;
  refs: CameraRefs;
  startTimer: () => void;
  stopRecording: () => Promise<Blob | null>;
  startRecording: () => void;
  switchCamera: () => Promise<void>;
  toggleFlash: () => Promise<void>;
  cancelTimer: () => void;
}

function cameraShortcutAllowed(
  event: KeyboardEvent,
  element: HTMLElement,
): boolean {
  return !(
    event.defaultPrevented ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey ||
    event.repeat ||
    event.target !== element
  );
}

function bindCameraKeyboard(context: KeyboardBindingContext) {
  if (!context.enableKeyboardShortcuts) return;
  const element = context.refs.gestureContainerRef.current;

  if (!element) return;

  const keydown = (event: KeyboardEvent) => {
    if (!cameraShortcutAllowed(event, element)) return;

    switch (event.key.toLowerCase()) {
      case KEYBOARD_SHORTCUTS.capture:
        event.preventDefault();
        context.startTimer();
        break;
      case KEYBOARD_SHORTCUTS.record:
        event.preventDefault();

        if (context.refs.recordingRef.current) void context.stopRecording();
        else context.startRecording();
        break;
      case KEYBOARD_SHORTCUTS.switchCamera:
        event.preventDefault();
        void context.switchCamera();
        break;
      case KEYBOARD_SHORTCUTS.toggleFlash:
        event.preventDefault();
        void context.toggleFlash();
        break;
      case "escape":
        event.preventDefault();
        context.cancelTimer();
        break;
    }
  };

  element.addEventListener("keydown", keydown);

  return () => element.removeEventListener("keydown", keydown);
}

interface GestureBindingContext {
  enableGestures: boolean;
  refs: CameraRefs;
  gestureOptions: UseCameraOptions["gestureOptions"];
  gestureStarted: (type: CameraGestureState["gestureType"]) => void;
  gestureEnded: (type: CameraGestureState["gestureType"]) => void;
  setZoom: (next: number) => void;
  switchCamera: () => Promise<void>;
  startTimer: () => void;
  focusAt: (point: Point) => void;
}

function pointerSeparation(pointers: Map<number, Point>) {
  const [a, b] = Array.from(pointers.values());

  return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
}

function beginCameraPointer(
  context: GestureBindingContext,
  element: HTMLElement,
  state: CameraPointerSession,
  event: PointerEvent,
) {
  if (
    !(event.target instanceof HTMLElement) ||
    event.target.closest("button,input,select,textarea,a,[role=slider]") ||
    !context.refs.streamRef.current?.active
  )
    return;
  state.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

  if (state.pointers.size === 1) {
    state.origin = { x: event.clientX, y: event.clientY };
    state.moved = false;
  }

  if (
    state.pointers.size === 2 &&
    context.gestureOptions?.enablePinchToZoom !== false
  ) {
    state.distance = pointerSeparation(state.pointers);
    state.initialZoom = context.refs.zoomRef.current;
    state.gesture = "pinch";
    context.gestureStarted(state.gesture);
  }

  try {
    element.setPointerCapture(event.pointerId);
  } catch {
    /* Synthetic or rejected pointer capture should not abort gesture handling. */
  }
}

function moveCameraPointer(
  context: GestureBindingContext,
  state: CameraPointerSession,
  event: PointerEvent,
) {
  if (!state.pointers.has(event.pointerId)) return;
  state.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

  if (
    state.origin &&
    Math.hypot(event.clientX - state.origin.x, event.clientY - state.origin.y) >
      8
  )
    state.moved = true;

  if (state.gesture !== "pinch" || state.distance <= 0) return;
  event.preventDefault();
  context.setZoom(
    state.initialZoom *
      (pointerSeparation(state.pointers) / state.distance) **
        (context.gestureOptions?.zoomSensitivity ?? 1),
  );
}

function tapCameraPointer(
  context: GestureBindingContext,
  element: HTMLElement,
  state: CameraPointerSession,
  event: PointerEvent,
) {
  const now = Date.now();

  if (
    context.gestureOptions?.enableDoubleTapToCapture !== false &&
    now - state.lastTap < GESTURE_CONFIG.doubleTapToCapture.maxDelay
  ) {
    context.gestureStarted("doubleTap");
    context.startTimer();
    context.gestureEnded("doubleTap");
    state.lastTap = 0;

    return;
  }

  state.lastTap = now;

  if (context.gestureOptions?.enableTapToFocus === false) return;
  const rect = element.getBoundingClientRect();

  if (rect.width <= 0 || rect.height <= 0) return;
  context.gestureStarted("tap");
  context.focusAt({
    x: (event.clientX - rect.left) / rect.width,
    y: (event.clientY - rect.top) / rect.height,
  });
  context.gestureEnded("tap");
}

function releaseCameraPointer(
  context: GestureBindingContext,
  element: HTMLElement,
  state: CameraPointerSession,
  event: PointerEvent,
) {
  if (!state.origin) return;
  const dx = event.clientX - state.origin.x;
  const dy = event.clientY - state.origin.y;

  if (
    state.moved &&
    Math.abs(dx) >= GESTURE_CONFIG.swipeToSwitch.threshold &&
    Math.abs(dx) > Math.abs(dy) * 2 &&
    context.gestureOptions?.enableSwipeToSwitch !== false
  ) {
    context.gestureStarted("swipe");
    void context.switchCamera();
    context.gestureEnded("swipe");
  } else if (!state.moved) {
    tapCameraPointer(context, element, state, event);
  }
}

function bindCameraGestures(context: GestureBindingContext) {
  if (!context.enableGestures) return;
  const element = context.refs.gestureContainerRef.current;

  if (!element) return;

  const state: CameraPointerSession = {
    pointers: new Map(),
    origin: null,
    moved: false,
    distance: 0,
    initialZoom: 1,
    lastTap: 0,
    gesture: null,
  };

  const down = (event: PointerEvent) =>
    beginCameraPointer(context, element, state, event);

  const move = (event: PointerEvent) =>
    moveCameraPointer(context, state, event);

  const end = (event: PointerEvent) => {
    if (!state.pointers.has(event.pointerId)) return;
    state.pointers.delete(event.pointerId);

    if (
      event.type !== "pointercancel" &&
      event.type !== "lostpointercapture" &&
      state.pointers.size === 0 &&
      state.origin &&
      state.gesture !== "pinch"
    )
      releaseCameraPointer(context, element, state, event);

    if (state.pointers.size !== 0) return;

    if (state.gesture) context.gestureEnded(state.gesture);
    state.gesture = null;
    state.origin = null;
  };

  element.addEventListener("pointerdown", down);
  element.addEventListener("pointermove", move, { passive: false });
  element.addEventListener("pointerup", end);
  element.addEventListener("pointercancel", end);
  element.addEventListener("lostpointercapture", end);

  return () => {
    element.removeEventListener("pointerdown", down);
    element.removeEventListener("pointermove", move);
    element.removeEventListener("pointerup", end);
    element.removeEventListener("pointercancel", end);
    element.removeEventListener("lostpointercapture", end);
  };
}

interface VisibilityBindingContext {
  refs: CameraRefs;
  setters: CameraSetters;
  cancelTimer: () => void;
  stopVoiceListening: () => void;
  stop: () => Promise<void>;
}

function suspendCameraVisibility(context: VisibilityBindingContext) {
  const { refs, setters } = context;
  context.cancelTimer();
  context.stopVoiceListening();

  if (refs.captureFeedbackRef.current) {
    clearTimeout(refs.captureFeedbackRef.current);
    refs.captureFeedbackRef.current = null;
  }

  const recorder = refs.recordingRef.current?.recorder;

  if (recorder?.state === "recording") {
    recorder.pause();
    refs.recordingVisibilityPausedRef.current = true;
  } else {
    refs.recordingVisibilityPausedRef.current = false;
  }

  if (refs.streamRef.current) {
    refs.visibilityPausedRef.current = true;
    refs.streamRef.current.getVideoTracks().forEach((track) => {
      track.enabled = false;
    });
    setters.setIsPaused(true);
    setters.setStatus("paused");
  }
}

function resumeCameraVisibility(context: VisibilityBindingContext) {
  const { refs, setters } = context;
  refs.visibilityPausedRef.current = false;

  if (!refs.streamRef.current) {
    refs.recordingVisibilityPausedRef.current = false;

    return;
  }

  refs.streamRef.current.getVideoTracks().forEach((track) => {
    track.enabled = true;
  });

  if (
    refs.recordingVisibilityPausedRef.current &&
    refs.recordingRef.current?.recorder.state === "paused"
  )
    refs.recordingRef.current.recorder.resume();
  refs.recordingVisibilityPausedRef.current = false;
  setters.setIsPaused(refs.recordingRef.current?.recorder.state === "paused");
  setters.setStatus("ready");
}

function bindCameraVisibility(context: VisibilityBindingContext) {
  const visibility = () => {
    if (document.hidden) suspendCameraVisibility(context);
    else resumeCameraVisibility(context);
  };

  const pagehide = () => {
    void context.stop();
  };

  document.addEventListener("visibilitychange", visibility);
  window.addEventListener("pagehide", pagehide);

  return () => {
    document.removeEventListener("visibilitychange", visibility);
    window.removeEventListener("pagehide", pagehide);
  };
}

function syncZoomRef(refs: CameraRefs, zoom: number) {
  refs.zoomRef.current = zoom;
}

function clearCameraTimer(refs: CameraRefs, setters: CameraSetters) {
  if (refs.timerRef.current) clearInterval(refs.timerRef.current);
  refs.timerRef.current = null;

  if (refs.mountedRef.current) {
    setters.setTimerRemaining(0);
    setters.setIsTimerActive(false);
  }
}

function abortCameraRecognition(refs: CameraRefs, setters: CameraSetters) {
  const recognition = refs.recognitionRef.current;
  refs.recognitionRef.current = null;

  if (recognition) {
    recognition.onresult = null;
    recognition.onerror = null;
    recognition.onend = null;
    recognition.abort();
  }

  if (refs.mountedRef.current) setters.setIsVoiceListening(false);
}

function applyCameraZoom(
  refs: CameraRefs,
  setters: CameraSetters,
  minZoom: number,
  maxZoom: number,
  next: number,
) {
  if (!Number.isFinite(next)) return;

  const normalized = Math.max(minZoom, Math.min(maxZoom, next));
  refs.zoomRef.current = normalized;
  setters.setZoomState(normalized);
}

function clearCameraFocus(refs: CameraRefs, setters: CameraSetters) {
  if (refs.focusTimerRef.current) clearTimeout(refs.focusTimerRef.current);
  refs.focusTimerRef.current = null;
  setters.setFocusPoint(null);
  setters.setIsFocusing(false);
}

function startCameraCountdown(
  refs: CameraRefs,
  setters: CameraSetters,
  timerDuration: CameraTimerDuration,
  cancelTimer: () => void,
  capture: () => CaptureResult | null,
) {
  if (
    !refs.streamRef.current?.active ||
    refs.timerRef.current ||
    document.hidden
  )
    return;

  if (timerDuration === 0) {
    capture();

    return;
  }

  let remaining: number = timerDuration;
  setters.setTimerRemaining(remaining);
  setters.setIsTimerActive(true);
  refs.timerRef.current = setInterval(() => {
    remaining -= 1;

    if (remaining <= 0) {
      cancelTimer();
      capture();
    } else setters.setTimerRemaining(remaining);
  }, 1000);
}

function mountCameraLifecycle(refs: CameraRefs, stopUnmounted: () => void) {
  refs.mountedRef.current = true;

  return () => {
    refs.mountedRef.current = false;
    stopUnmounted();
  };
}

function observeCameraAutoStart(
  refs: CameraRefs,
  autoStart: boolean,
  startVisible: () => void,
) {
  if (!autoStart) return;
  const element = refs.gestureContainerRef.current ?? refs.videoRef.current;
  let observer: IntersectionObserver | undefined;
  let intersecting = typeof IntersectionObserver === "undefined";

  const tryStart = () => {
    if (
      intersecting &&
      element &&
      !document.hidden &&
      !element.closest("[hidden],[inert]")
    ) {
      startVisible();
      observer?.disconnect();
      document.removeEventListener("visibilitychange", tryStart);
    }
  };

  if (element && typeof IntersectionObserver !== "undefined") {
    observer = new IntersectionObserver((entries) => {
      intersecting = entries.some((entry) => entry.isIntersecting);
      tryStart();
    });
    observer.observe(element);
  } else {
    tryStart();
  }

  document.addEventListener("visibilitychange", tryStart);

  return () => {
    observer?.disconnect();
    document.removeEventListener("visibilitychange", tryStart);
  };
}

function useCameraRefs(
  initialFacingMode: CameraFacingMode,
  minZoom: number,
): CameraRefs {
  const videoRef = useRef<HTMLVideoElement>(null);
  const gestureContainerRef = useRef<HTMLDivElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const mountedRef = useRef(true);
  const requestRef = useRef(0);
  const startupRef = useRef<Promise<void> | null>(null);
  const startupAbortRef = useRef<AbortController | null>(null);
  const recordingRef = useRef<RecordingSession | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const captureFeedbackRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const focusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const recognitionRef = useRef<CameraSpeechRecognition | null>(null);
  const zoomRef = useRef(minZoom);
  const facingRef = useRef(initialFacingMode);
  const visibilityPausedRef = useRef(false);
  const recordingVisibilityPausedRef = useRef(false);

  return useMemo(
    () => ({
      videoRef,
      gestureContainerRef,
      streamRef,
      mountedRef,
      requestRef,
      startupRef,
      startupAbortRef,
      recordingRef,
      timerRef,
      captureFeedbackRef,
      focusTimerRef,
      recognitionRef,
      zoomRef,
      facingRef,
      visibilityPausedRef,
      recordingVisibilityPausedRef,
    }),
    [],
  );
}

async function enumerateCameraDevices(
  refs: CameraRefs,
  setDevices: CameraSetters["setDevices"],
): Promise<void> {
  if (!isMediaDevicesSupported()) return;

  try {
    const found = await navigator.mediaDevices.enumerateDevices();

    if (!refs.mountedRef.current) return;
    setDevices(
      found
        .filter((device) => device.kind === "videoinput")
        .map((device, index) => ({
          deviceId: device.deviceId,
          kind: "videoinput",
          label: device.label || "Camera " + (index + 1),
          groupId: device.groupId,
        })),
    );
  } catch {
    /* Enumeration is optional; capture can still be available. */
  }
}

async function restartCameraWithOverride(
  refs: CameraRefs,
  stop: () => Promise<void>,
  start: (override?: CameraStreamOverride) => Promise<void>,
  override: CameraStreamOverride,
): Promise<void> {
  const stopped = stop();
  const request = refs.requestRef.current;
  await stopped;
  await delay(HARDWARE_RELEASE_DELAY_MS);

  if (refs.mountedRef.current && request === refs.requestRef.current)
    await start(override);
}

function reportCameraError(
  refs: CameraRefs,
  setError: CameraSetters["setError"],
  onError: UseCameraOptions["onError"],
  code: CameraErrorCode,
  message: string,
  suggestion?: string,
) {
  const next: CameraError = { code, message, recoverable: true, suggestion };

  if (refs.mountedRef.current) setError(next);
  onError?.(next);
}

function finishCameraRecording(refs: CameraRefs): Promise<Blob | null> {
  const session = refs.recordingRef.current;

  if (!session) return Promise.resolve(null);

  if (session.recorder.state !== "inactive") session.recorder.stop();

  return session.result;
}

async function toggleCameraFlash(
  refs: CameraRefs,
  setIsFlashOn: CameraSetters["setIsFlashOn"],
  isFlashOn: boolean,
) {
  const track = refs.streamRef.current?.getVideoTracks()[0];

  if (!track || !isTorchSupported(track)) return;
  const request = refs.requestRef.current;

  if (
    (await toggleTorch(track, !isFlashOn)) &&
    refs.mountedRef.current &&
    request === refs.requestRef.current
  )
    setIsFlashOn(!isFlashOn);
}

const noopVoiceSubscribe = () => () => {};
const getVoiceSupportedClient = () => !!speechConstructor();
const getVoiceSupportedServer = () => false;

function useCameraFeatureState() {
  const [focusPoint, setFocusPoint] = useState<Point | null>(null);
  const [isFocusing, setIsFocusing] = useState(false);
  const [isFocusSupported, setIsFocusSupported] = useState(false);
  const [timerDuration, setTimerDuration] = useState<CameraTimerDuration>(0);
  const [timerRemaining, setTimerRemaining] = useState(0);
  const [isTimerActive, setIsTimerActive] = useState(false);
  const [isVoiceListening, setIsVoiceListening] = useState(false);

  const isVoiceSupported = useSyncExternalStore(
    noopVoiceSubscribe,
    getVoiceSupportedClient,
    getVoiceSupportedServer,
  );

  const [lastVoiceCommand, setLastVoiceCommand] =
    useState<CameraVoiceCommand | null>(null);

  const [permissionState, setPermissionState] =
    useState<UseCameraReturn["permissionState"]>("unknown");

  const featureSetters = useMemo(
    () => ({
      setFocusPoint,
      setIsFocusing,
      setIsFocusSupported,
      setTimerRemaining,
      setIsTimerActive,
      setIsVoiceListening,
      setLastVoiceCommand,
      setPermissionState,
    }),
    [],
  );

  return {
    setTimerDuration,
    featureSetters,
    featureState: {
      focusPoint,
      isFocusing,
      isFocusSupported,
      timerDuration,
      timerRemaining,
      isTimerActive,
      isVoiceListening,
      isVoiceSupported,
      lastVoiceCommand,
      permissionState,
    },
  };
}

function useCameraStateStore(config: CameraConfig, refs: CameraRefs) {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [status, setStatus] = useState<CameraStatus>("idle");
  const [error, setError] = useState<CameraError | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [activeDeviceId, setActiveDeviceId] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState(config.facingMode);
  const [isRecording, setIsRecording] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);
  const [isFlashSupported, setIsFlashSupported] = useState(false);
  const [isFlashOn, setIsFlashOn] = useState(false);
  const [zoomState, setZoomState] = useState(config.minZoom);

  const { setTimerDuration, featureSetters, featureState } =
    useCameraFeatureState();

  const zoom = Math.max(config.minZoom, Math.min(config.maxZoom, zoomState));

  useEffect(() => {
    syncZoomRef(refs, zoom);
  }, [zoom, refs]);

  const setters = useMemo<CameraSetters>(
    () => ({
      setStream,
      setStatus,
      setError,
      setDevices,
      setActiveDeviceId,
      setFacingMode,
      setIsRecording,
      setIsPaused,
      setIsRetrying,
      setIsFlashSupported,
      setIsFlashOn,
      setZoomState,
      ...featureSetters,
    }),
    [featureSetters],
  );

  return {
    setters,
    setTimerDuration,
    state: {
      stream,
      status,
      error,
      devices,
      activeDeviceId,
      facingMode,
      isRecording,
      isPaused,
      isRetrying,
      isFlashSupported,
      isFlashOn,
      zoom,
      ...featureState,
    },
  };
}

interface CoreActionsInput {
  config: CameraConfig;
  refs: CameraRefs;
  setters: CameraSetters;
  activeDeviceId: string | null;
}

function setRecordingPaused(
  refs: CameraRefs,
  setIsPaused: CameraSetters["setIsPaused"],
  paused: boolean,
) {
  const recorder = refs.recordingRef.current?.recorder;

  if (paused && recorder?.state === "recording") {
    recorder.pause();
    setIsPaused(true);
  } else if (!paused && recorder?.state === "paused" && !document.hidden) {
    recorder.resume();
    setIsPaused(false);
  }
}

function useMemoizedConstraints(
  constraints: CameraConstraints | undefined,
): CameraConstraints {
  const width = constraints?.width;
  const height = constraints?.height;
  const aspectRatio = constraints?.aspectRatio;
  const frameRate = constraints?.frameRate;

  return useMemo(
    () => ({ width, height, aspectRatio, frameRate }),
    [width, height, aspectRatio, frameRate],
  );
}

function useCameraCoreActions({
  config,
  refs,
  setters,
  activeDeviceId,
}: CoreActionsInput) {
  const { onError } = config;
  const constraints = useMemoizedConstraints(config.constraints);

  const createError = useCallback(
    (code: CameraErrorCode, message: string, suggestion?: string) =>
      reportCameraError(
        refs,
        setters.setError,
        onError,
        code,
        message,
        suggestion,
      ),
    [onError, refs, setters],
  );

  const refreshDevices = useCallback(
    () => enumerateCameraDevices(refs, setters.setDevices),
    [refs, setters],
  );

  const cancelTimer = useCallback(
    () => clearCameraTimer(refs, setters),
    [refs, setters],
  );

  const stopVoiceListening = useCallback(
    () => abortCameraRecognition(refs, setters),
    [refs, setters],
  );

  const stopRecording = useCallback(() => finishCameraRecording(refs), [refs]);

  const stop = useCallback(
    () =>
      stopCameraStream({
        refs,
        setters,
        cancelTimer,
        stopVoiceListening,
        stopRecording,
      }),
    [cancelTimer, refs, setters, stopRecording, stopVoiceListening],
  );

  const start = useCallback(
    (override?: CameraStreamOverride) =>
      startCameraStream(
        {
          refs,
          setters,
          activeDeviceId,
          constraints,
          createError,
          stop,
          refreshDevices,
        },
        override,
      ),
    [
      activeDeviceId,
      constraints,
      createError,
      refreshDevices,
      refs,
      setters,
      stop,
    ],
  );

  return {
    createError,
    refreshDevices,
    cancelTimer,
    stopVoiceListening,
    stopRecording,
    stop,
    start,
  };
}

interface CaptureDeviceActionsInput {
  config: CameraConfig;
  refs: CameraRefs;
  setters: CameraSetters;
  core: ReturnType<typeof useCameraCoreActions>;
  isFlashOn: boolean;
}

function useCameraCaptureAndDeviceActions({
  config,
  refs,
  setters,
  core,
  isFlashOn,
}: CaptureDeviceActionsInput) {
  const { createError, stop, start } = core;

  const capture = useCallback(
    () =>
      captureCameraFrame({
        refs,
        setters,
        mirrorCapture: config.mirrorCapture,
        captureFormat: config.captureFormat,
        captureQuality: config.captureQuality,
        enableHaptics: config.enableHaptics,
        onCapture: config.onCapture,
        createError,
      }),
    [
      config.captureFormat,
      config.captureQuality,
      config.enableHaptics,
      config.mirrorCapture,
      config.onCapture,
      createError,
      refs,
      setters,
    ],
  );

  const startRecording = useCallback(
    () => beginCameraRecording({ refs, setters, createError }),
    [createError, refs, setters],
  );

  const pauseRecording = useCallback(
    () => setRecordingPaused(refs, setters.setIsPaused, true),
    [refs, setters],
  );

  const resumeRecording = useCallback(
    () => setRecordingPaused(refs, setters.setIsPaused, false),
    [refs, setters],
  );

  const switchCamera = useCallback(
    () =>
      restartCameraWithOverride(refs, stop, start, {
        facingMode: refs.facingRef.current === "user" ? "environment" : "user",
        deviceId: null,
      }),
    [refs, start, stop],
  );

  const switchDevice = useCallback(
    (deviceId: string) =>
      restartCameraWithOverride(refs, stop, start, { deviceId }),
    [refs, start, stop],
  );

  const toggleFlash = useCallback(
    () => toggleCameraFlash(refs, setters.setIsFlashOn, isFlashOn),
    [isFlashOn, refs, setters],
  );

  const requestPermission = useCallback(async () => {
    await start();

    return !!refs.streamRef.current?.active;
  }, [refs, start]);

  return {
    capture,
    startRecording,
    pauseRecording,
    resumeRecording,
    switchCamera,
    switchDevice,
    toggleFlash,
    requestPermission,
  };
}

interface FocusTimerActionsInput {
  config: CameraConfig;
  refs: CameraRefs;
  setters: CameraSetters;
  cancelTimer: () => void;
  capture: () => CaptureResult | null;
  isFocusSupported: boolean;
  timerDuration: CameraTimerDuration;
}

function useCameraFocusAndTimerActions({
  config,
  refs,
  setters,
  cancelTimer,
  capture,
  isFocusSupported,
  timerDuration,
}: FocusTimerActionsInput) {
  const { minZoom, maxZoom } = config;

  const setZoom = useCallback(
    (next: number) => applyCameraZoom(refs, setters, minZoom, maxZoom, next),
    [maxZoom, minZoom, refs, setters],
  );

  const zoomIn = useCallback(
    (step = 0.5) => setZoom(refs.zoomRef.current + step),
    [refs, setZoom],
  );

  const zoomOut = useCallback(
    (step = 0.5) => setZoom(refs.zoomRef.current - step),
    [refs, setZoom],
  );

  const resetZoom = useCallback(() => setZoom(1), [setZoom]);

  const unlockFocus = useCallback(
    () => clearCameraFocus(refs, setters),
    [refs, setters],
  );

  const focusAt = useCallback(
    (point: Point) => focusCameraAt({ refs, setters, isFocusSupported }, point),
    [isFocusSupported, refs, setters],
  );

  const startTimer = useCallback(
    () =>
      startCameraCountdown(refs, setters, timerDuration, cancelTimer, capture),
    [cancelTimer, capture, refs, setters, timerDuration],
  );

  return {
    setZoom,
    zoomIn,
    zoomOut,
    resetZoom,
    unlockFocus,
    focusAt,
    startTimer,
  };
}

interface VoiceActionsInput {
  config: CameraConfig;
  refs: CameraRefs;
  setters: CameraSetters;
  core: ReturnType<typeof useCameraCoreActions>;
  media: ReturnType<typeof useCameraCaptureAndDeviceActions> &
    ReturnType<typeof useCameraFocusAndTimerActions>;
}

function useCameraVoiceActions({
  config,
  refs,
  setters,
  core,
  media,
}: VoiceActionsInput) {
  const { stopVoiceListening, stopRecording, createError } = core;

  const voiceContext: VoiceContext = useMemo(
    () => ({
      refs,
      setters,
      voiceOptions: {
        language: config.voiceOptions?.language,
        continuous: config.voiceOptions?.continuous,
        confidenceThreshold: config.voiceOptions?.confidenceThreshold,
      },
      enableVoiceControl: config.enableVoiceControl,
      onVoiceCommand: config.onVoiceCommand,
      capture: media.capture,
      startRecording: media.startRecording,
      stopRecording,
      switchCamera: media.switchCamera,
      zoomIn: media.zoomIn,
      zoomOut: media.zoomOut,
      toggleFlash: media.toggleFlash,
      startTimer: media.startTimer,
      stopVoiceListening,
      createError,
    }),
    [
      config.enableVoiceControl,
      config.onVoiceCommand,
      config.voiceOptions?.confidenceThreshold,
      config.voiceOptions?.continuous,
      config.voiceOptions?.language,
      createError,
      media.capture,
      media.startRecording,
      media.startTimer,
      media.switchCamera,
      media.toggleFlash,
      media.zoomIn,
      media.zoomOut,
      refs,
      setters,
      stopRecording,
      stopVoiceListening,
    ],
  );

  const voiceContextRef = useRef(voiceContext);

  useEffect(() => {
    voiceContextRef.current = voiceContext;
  }, [voiceContext]);

  const startVoiceListening = useCallback(
    (
      requestedLanguage?: string,
      overrideCommand?: UseCameraOptions["onVoiceCommand"],
    ) =>
      listenForCameraCommands(
        () => voiceContextRef.current,
        requestedLanguage,
        overrideCommand,
      ),
    [],
  );

  const toggleVoiceListening = useCallback(() => {
    if (refs.recognitionRef.current) stopVoiceListening();
    else startVoiceListening();
  }, [refs, startVoiceListening, stopVoiceListening]);

  return { startVoiceListening, toggleVoiceListening };
}

interface EffectsInput {
  config: CameraConfig;
  refs: CameraRefs;
  setters: CameraSetters;
  status: CameraStatus;
  core: ReturnType<typeof useCameraCoreActions>;
  media: ReturnType<typeof useCameraCaptureAndDeviceActions> &
    ReturnType<typeof useCameraFocusAndTimerActions>;
}

function useCameraInputEffects({ config, refs, core, media }: EffectsInput) {
  useEffect(
    () =>
      bindCameraKeyboard({
        enableKeyboardShortcuts: config.enableKeyboardShortcuts,
        refs,
        startTimer: media.startTimer,
        stopRecording: core.stopRecording,
        startRecording: media.startRecording,
        switchCamera: media.switchCamera,
        toggleFlash: media.toggleFlash,
        cancelTimer: core.cancelTimer,
      }),
    [
      config.enableKeyboardShortcuts,
      core.cancelTimer,
      core.stopRecording,
      media.startRecording,
      media.startTimer,
      media.switchCamera,
      media.toggleFlash,
      refs,
    ],
  );

  const gestureStarted = useEffectEvent(
    (type: CameraGestureState["gestureType"]) => config.onGestureStart?.(type),
  );

  const gestureEnded = useEffectEvent(
    (type: CameraGestureState["gestureType"]) => config.onGestureEnd?.(type),
  );

  const handleSetZoom = useEffectEvent((level: number) => media.setZoom(level));
  const handleSwitchCamera = useEffectEvent(() => media.switchCamera());
  const handleStartTimer = useEffectEvent(() => media.startTimer());
  const handleFocusAt = useEffectEvent((point: Point) => media.focusAt(point));

  useEffect(
    () =>
      bindCameraGestures({
        enableGestures: config.enableGestures,
        refs,
        gestureOptions: {
          enablePinchToZoom: config.gestureOptions?.enablePinchToZoom,
          enableTapToFocus: config.gestureOptions?.enableTapToFocus,
          enableDoubleTapToCapture:
            config.gestureOptions?.enableDoubleTapToCapture,
          enableSwipeToSwitch: config.gestureOptions?.enableSwipeToSwitch,
          zoomSensitivity: config.gestureOptions?.zoomSensitivity,
        },
        gestureStarted,
        gestureEnded,
        setZoom: handleSetZoom,
        switchCamera: handleSwitchCamera,
        startTimer: handleStartTimer,
        focusAt: handleFocusAt,
      }),
    [
      config.enableGestures,
      config.gestureOptions?.enableDoubleTapToCapture,
      config.gestureOptions?.enablePinchToZoom,
      config.gestureOptions?.enableSwipeToSwitch,
      config.gestureOptions?.enableTapToFocus,
      config.gestureOptions?.zoomSensitivity,
      refs,
    ],
  );
}

function useCameraLifecycleEffects({
  config,
  refs,
  setters,
  status,
  core,
}: EffectsInput) {
  const { refreshDevices, cancelTimer, stopVoiceListening, stop } = core;

  const reportStatus = useEffectEvent((next: CameraStatus) =>
    config.onStatusChange?.(next),
  );

  useEffect(() => {
    reportStatus(status);
  }, [status]);

  useEffect(
    () =>
      bindCameraVisibility({
        refs,
        setters,
        cancelTimer,
        stopVoiceListening,
        stop,
      }),
    [cancelTimer, refs, setters, stop, stopVoiceListening],
  );

  useEffect(() => {
    if (!isMediaDevicesSupported()) return;

    const deviceChange = () => {
      void refreshDevices();
    };

    navigator.mediaDevices.addEventListener("devicechange", deviceChange);
    void refreshDevices();

    return () =>
      navigator.mediaDevices.removeEventListener("devicechange", deviceChange);
  }, [refreshDevices]);

  const startVisible = useEffectEvent(() => {
    if (config.autoStart && !document.hidden) void core.start();
  });

  const stopUnmounted = useEffectEvent(() => {
    void core.stop();
  });

  useEffect(() => mountCameraLifecycle(refs, stopUnmounted), [refs]);

  useEffect(
    () => observeCameraAutoStart(refs, config.autoStart, startVisible),
    [config.autoStart, refs],
  );
}

export function useCamera(options: UseCameraOptions = {}): UseCameraReturn {
  const config = resolveCameraConfig(options);
  const refs = useCameraRefs(config.facingMode, config.minZoom);

  const { setters, setTimerDuration, state } = useCameraStateStore(
    config,
    refs,
  );

  const core = useCameraCoreActions({
    config,
    refs,
    setters,
    activeDeviceId: state.activeDeviceId,
  });

  const captureDevice = useCameraCaptureAndDeviceActions({
    config,
    refs,
    setters,
    core,
    isFlashOn: state.isFlashOn,
  });

  const focusTimer = useCameraFocusAndTimerActions({
    config,
    refs,
    setters,
    cancelTimer: core.cancelTimer,
    capture: captureDevice.capture,
    isFocusSupported: state.isFocusSupported,
    timerDuration: state.timerDuration,
  });

  const media = { ...captureDevice, ...focusTimer };
  const voice = useCameraVoiceActions({ config, refs, setters, core, media });

  const effectsInput: EffectsInput = {
    config,
    refs,
    setters,
    status: state.status,
    core,
    media,
  };

  useCameraInputEffects(effectsInput);
  useCameraLifecycleEffects(effectsInput);

  return {
    videoRef: refs.videoRef,
    gestureContainerRef: refs.gestureContainerRef,
    ...state,
    minZoom: config.minZoom,
    maxZoom: config.maxZoom,
    start: core.start,
    stop: core.stop,
    refreshDevices: core.refreshDevices,
    cancelTimer: core.cancelTimer,
    stopVoiceListening: core.stopVoiceListening,
    stopRecording: core.stopRecording,
    ...media,
    setTimerDuration,
    ...voice,
  };
}
