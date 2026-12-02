import * as React from "react";
import {
  AUTO_TOKEN_VALUE,
  DEFAULT_DOC_FONT_PRESET,
  DEFAULT_PRESET_NAME,
  DOC_THEME_PRESETS,
  findThemeRecipeMeta,
  readStoredStudioState,
  syncThemeStudioDom,
  writeStoredStudioValue,
  type BaseColorChoice,
  type DocFontPresetName,
  type DocThemePresetItem,
  type RadiusChoice,
  type StudioStorageKey,
  type SurfaceChoice,
} from "@/lib/theme-studio";

export type ThemePreset = DocThemePresetItem;

export const themePresets = DOC_THEME_PRESETS;

export const DEFAULT_PRESET = DEFAULT_PRESET_NAME;

export const AUTO_VALUE = AUTO_TOKEN_VALUE;

export type BaseColorSelection = BaseColorChoice;

export type RadiusSelection = RadiusChoice;

export type SurfaceSelection = SurfaceChoice;

interface PresetContextValue {
  presetName: string;
  setPresetName: (name: string) => void;
  baseColor: BaseColorSelection;
  setBaseColor: (value: BaseColorSelection) => void;
  fontPreset: DocFontPresetName;
  setFontPreset: (value: DocFontPresetName) => void;
  radius: RadiusSelection;
  setRadius: (value: RadiusSelection) => void;
  surface: SurfaceSelection;
  setSurface: (value: SurfaceSelection) => void;
  applyRecipe: (themeName: string) => void;
  resetAll: () => void;
  isCustomized: boolean;
  presets: ThemePreset[];
}

const PresetContext = React.createContext<PresetContextValue | null>(null);

function useStudioField<T extends string>(
  field: StudioStorageKey,
  initial: T,
): [T, React.Dispatch<React.SetStateAction<T>>] {
  const [value, setValue] = React.useState<T>(initial);

  React.useEffect(() => {
    writeStoredStudioValue(field, value);
  }, [field, value]);

  return [value, setValue];
}

export function PresetProvider({ children }: { children: React.ReactNode }) {
  const [initial] = React.useState(readStoredStudioState);

  const [presetName, setPresetName] = useStudioField(
    "preset",
    initial.presetName,
  );

  const [baseColor, setBaseColor] = useStudioField(
    "baseColor",
    initial.baseColor,
  );

  const [fontPreset, setFontPreset] = useStudioField(
    "fontPreset",
    initial.fontPreset,
  );

  const [radius, setRadius] = useStudioField("radius", initial.radius);

  const [surface, setSurface] = useStudioField("surface", initial.surface);

  React.useLayoutEffect(() => {
    syncThemeStudioDom({ presetName, baseColor, fontPreset, radius, surface });
  }, [presetName, baseColor, fontPreset, radius, surface]);

  const applyRecipe = React.useCallback(
    (themeName: string) => {
      const meta = findThemeRecipeMeta(themeName);

      setPresetName(themeName);
      setBaseColor(AUTO_VALUE);
      setRadius(AUTO_VALUE);
      setSurface(AUTO_VALUE);
      setFontPreset(meta?.fontPreset ?? DEFAULT_DOC_FONT_PRESET);
    },
    [setBaseColor, setFontPreset, setPresetName, setRadius, setSurface],
  );

  const resetAll = React.useCallback(() => {
    setPresetName(DEFAULT_PRESET);
    setBaseColor(AUTO_VALUE);
    setFontPreset(DEFAULT_DOC_FONT_PRESET);
    setRadius(AUTO_VALUE);
    setSurface(AUTO_VALUE);
  }, [setBaseColor, setFontPreset, setPresetName, setRadius, setSurface]);

  const isCustomized =
    presetName !== DEFAULT_PRESET ||
    baseColor !== AUTO_VALUE ||
    fontPreset !== DEFAULT_DOC_FONT_PRESET ||
    radius !== AUTO_VALUE ||
    surface !== AUTO_VALUE;

  return (
    <PresetContext.Provider
      value={{
        presetName,
        setPresetName,
        baseColor,
        setBaseColor,
        fontPreset,
        setFontPreset,
        radius,
        setRadius,
        surface,
        setSurface,
        applyRecipe,
        resetAll,
        isCustomized,
        presets: themePresets,
      }}
    >
      {children}
    </PresetContext.Provider>
  );
}

export function usePreset(): PresetContextValue {
  const context = React.useContext(PresetContext);

  if (!context) throw new Error("usePreset must be used within PresetProvider");

  return context;
}

/** Swatch color for a preset: its light-scheme primary token. */
export function presetSwatch(preset: ThemePreset): string {
  return preset.cssVars.light["--primary"] ?? "var(--primary)";
}
