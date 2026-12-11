import type { ComponentProps as ReactComponentProps } from "react";
import * as React from "react";
import {
  IconHeart,
  IconStar,
  IconBookmark,
  IconDeviceMobile,
  IconSettings,
  IconUser,
  IconShield,
  IconCheck,
  IconPalette,
  IconAccessible,
  IconLock,
} from "@tabler/icons-react";
import {
  Checkbox,
  CheckboxWithLabel,
  CheckboxGroup,
  CheckboxCard,
  KiraCheckbox,
} from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  ComponentPage,
  PageHeader,
  FeatureGrid,
  DemoTabs,
  DemoWrapper,
  KeyboardShortcuts,
  UsageBlock,
  APIReference,
  Changelog,
} from "@/components/docs";

function BasicDemo() {
  return (
    <div className="flex items-center space-x-2">
      <Checkbox id="terms" />
      <Label htmlFor="terms">Accept terms and conditions</Label>
    </div>
  );
}

const basicCode = `import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"

export function BasicCheckbox() {
  return (
    <div className="flex items-center space-x-2">
      <Checkbox id="terms" />
      <Label htmlFor="terms">Accept terms and conditions</Label>
    </div>
  )
}`;

function SizesDemo() {
  return (
    <div className="flex items-center gap-6">
      <div className="flex items-center space-x-2">
        <Checkbox id="size-sm" size="sm" checked />
        <Label htmlFor="size-sm">Small</Label>
      </div>
      <div className="flex items-center space-x-2">
        <Checkbox id="size-default" size="default" checked />
        <Label htmlFor="size-default">Default</Label>
      </div>
      <div className="flex items-center space-x-2">
        <Checkbox id="size-lg" size="lg" checked />
        <Label htmlFor="size-lg">Large</Label>
      </div>
    </div>
  );
}

const sizesCode = `import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"

export function SizeVariants() {
  return (
    <div className="flex items-center gap-6">
      <div className="flex items-center space-x-2">
        <Checkbox id="size-sm" size="sm" checked />
        <Label htmlFor="size-sm">Small</Label>
      </div>
      <div className="flex items-center space-x-2">
        <Checkbox id="size-default" size="default" checked />
        <Label htmlFor="size-default">Default</Label>
      </div>
      <div className="flex items-center space-x-2">
        <Checkbox id="size-lg" size="lg" checked />
        <Label htmlFor="size-lg">Large</Label>
      </div>
    </div>
  )
}`;

function StylesDemo() {
  return (
    <div className="grid grid-cols-2 gap-6">
      <div className="space-y-3">
        <p className="text-sm font-medium">Default</p>
        <div className="flex items-center gap-4">
          <Checkbox variant="default" id="var-default-unchecked" />
          <Checkbox variant="default" id="var-default-checked" checked />
          <Checkbox
            variant="default"
            id="var-default-indeterminate"
            checked="indeterminate"
          />
        </div>
      </div>
      <div className="space-y-3">
        <p className="text-sm font-medium">Outline</p>
        <div className="flex items-center gap-4">
          <Checkbox variant="outline" id="var-outline-unchecked" />
          <Checkbox variant="outline" id="var-outline-checked" checked />
          <Checkbox
            variant="outline"
            id="var-outline-indeterminate"
            checked="indeterminate"
          />
        </div>
      </div>
      <div className="space-y-3">
        <p className="text-sm font-medium">Filled</p>
        <div className="flex items-center gap-4">
          <Checkbox variant="filled" id="var-filled-unchecked" />
          <Checkbox variant="filled" id="var-filled-checked" checked />
          <Checkbox
            variant="filled"
            id="var-filled-indeterminate"
            checked="indeterminate"
          />
        </div>
      </div>
      <div className="space-y-3">
        <p className="text-sm font-medium">Soft</p>
        <div className="flex items-center gap-4">
          <Checkbox variant="soft" id="var-soft-unchecked" />
          <Checkbox variant="soft" id="var-soft-checked" checked />
          <Checkbox
            variant="soft"
            id="var-soft-indeterminate"
            checked="indeterminate"
          />
        </div>
      </div>
    </div>
  );
}

const stylesCode = `import { Checkbox } from "@/components/ui/checkbox"

export function StyleVariants() {
  return (
    <div className="grid grid-cols-2 gap-6">
      {/* Default variant */}
      <div className="space-y-3">
        <p className="text-sm font-medium">Default</p>
        <div className="flex items-center gap-4">
          <Checkbox variant="default" />
          <Checkbox variant="default" checked />
          <Checkbox variant="default" checked="indeterminate" />
        </div>
      </div>

      {/* Outline variant */}
      <div className="space-y-3">
        <p className="text-sm font-medium">Outline</p>
        <div className="flex items-center gap-4">
          <Checkbox variant="outline" />
          <Checkbox variant="outline" checked />
          <Checkbox variant="outline" checked="indeterminate" />
        </div>
      </div>

      {/* Filled variant */}
      <div className="space-y-3">
        <p className="text-sm font-medium">Filled</p>
        <div className="flex items-center gap-4">
          <Checkbox variant="filled" />
          <Checkbox variant="filled" checked />
          <Checkbox variant="filled" checked="indeterminate" />
        </div>
      </div>

      {/* Soft variant */}
      <div className="space-y-3">
        <p className="text-sm font-medium">Soft</p>
        <div className="flex items-center gap-4">
          <Checkbox variant="soft" />
          <Checkbox variant="soft" checked />
          <Checkbox variant="soft" checked="indeterminate" />
        </div>
      </div>
    </div>
  )
}`;

function ColorsDemo() {
  return (
    <div className="grid grid-cols-2 gap-6">
      <div className="space-y-3">
        <p className="text-sm font-medium">Success</p>
        <div className="flex items-center gap-4">
          <Checkbox color="success" id="col-success-unchecked" />
          <Checkbox color="success" id="col-success-checked" checked />
          <Checkbox
            color="success"
            id="col-success-indeterminate"
            checked="indeterminate"
          />
        </div>
      </div>
      <div className="space-y-3">
        <p className="text-sm font-medium">Destructive</p>
        <div className="flex items-center gap-4">
          <Checkbox color="destructive" id="col-destructive-unchecked" />
          <Checkbox color="destructive" id="col-destructive-checked" checked />
          <Checkbox
            color="destructive"
            id="col-destructive-indeterminate"
            checked="indeterminate"
          />
        </div>
      </div>
      <div className="space-y-3">
        <p className="text-sm font-medium">Warning</p>
        <div className="flex items-center gap-4">
          <Checkbox color="warning" id="col-warning-unchecked" />
          <Checkbox color="warning" id="col-warning-checked" checked />
          <Checkbox
            color="warning"
            id="col-warning-indeterminate"
            checked="indeterminate"
          />
        </div>
      </div>
    </div>
  );
}

const colorsCode = `import { Checkbox } from "@/components/ui/checkbox"

export function ColorVariants() {
  return (
    <div className="grid grid-cols-2 gap-6">
      {/* Success color */}
      <div className="space-y-3">
        <p className="text-sm font-medium">Success</p>
        <div className="flex items-center gap-4">
          <Checkbox color="success" />
          <Checkbox color="success" checked />
          <Checkbox color="success" checked="indeterminate" />
        </div>
      </div>

      {/* Destructive color */}
      <div className="space-y-3">
        <p className="text-sm font-medium">Destructive</p>
        <div className="flex items-center gap-4">
          <Checkbox color="destructive" />
          <Checkbox color="destructive" checked />
          <Checkbox color="destructive" checked="indeterminate" />
        </div>
      </div>

      {/* Warning color */}
      <div className="space-y-3">
        <p className="text-sm font-medium">Warning</p>
        <div className="flex items-center gap-4">
          <Checkbox color="warning" />
          <Checkbox color="warning" checked />
          <Checkbox color="warning" checked="indeterminate" />
        </div>
      </div>
    </div>
  )
}`;

function IconsDemo() {
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Use the customIcon prop to display a different icon when checked.
      </p>
      <div className="flex items-center gap-6">
        <div className="flex items-center space-x-2">
          <Checkbox
            id="heart"
            variant="filled"
            customIcon={
              <IconHeart
                className="size-3"
                strokeWidth={3}
                aria-hidden="true"
              />
            }
          />
          <Label htmlFor="heart">Favorite</Label>
        </div>
        <div className="flex items-center space-x-2">
          <Checkbox
            id="star"
            variant="filled"
            customIcon={
              <IconStar className="size-3" strokeWidth={3} aria-hidden="true" />
            }
          />
          <Label htmlFor="star">Star</Label>
        </div>
        <div className="flex items-center space-x-2">
          <Checkbox
            id="bookmark"
            variant="filled"
            customIcon={
              <IconBookmark
                className="size-3"
                strokeWidth={3}
                aria-hidden="true"
              />
            }
          />
          <Label htmlFor="bookmark">Bookmark</Label>
        </div>
      </div>
    </div>
  );
}

const iconsCode = `import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { IconHeart, IconStar, IconBookmark } from "@tabler/icons-react"

export function CustomIcons() {
  return (
    <div className="flex items-center gap-6">
      <div className="flex items-center space-x-2">
        <Checkbox
          id="heart"
          variant="filled"
          customIcon={<IconHeart className="size-3" strokeWidth={3} aria-hidden="true" />}
        />
        <Label htmlFor="heart">Favorite</Label>
      </div>
      <div className="flex items-center space-x-2">
        <Checkbox
          id="star"
          variant="filled"
          customIcon={<IconStar className="size-3" strokeWidth={3} aria-hidden="true" />}
        />
        <Label htmlFor="star">Star</Label>
      </div>
      <div className="flex items-center space-x-2">
        <Checkbox
          id="bookmark"
          variant="filled"
          customIcon={<IconBookmark className="size-3" strokeWidth={3} aria-hidden="true" />}
        />
        <Label htmlFor="bookmark">Bookmark</Label>
      </div>
    </div>
  )
}`;

function StatesDemo() {
  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <p className="text-sm font-medium">Loading State</p>
        <div className="flex items-center gap-6">
          <Checkbox id="loading-unchecked" loading />
          <Checkbox id="loading-checked" checked loading />
          <Checkbox
            id="loading-indeterminate"
            checked="indeterminate"
            loading
          />
        </div>
      </div>

      <div className="space-y-3">
        <p className="text-sm font-medium">Error State</p>
        <div className="flex items-center gap-6">
          <Checkbox id="error-unchecked" error />
          <Checkbox id="error-checked" checked error />
          <Checkbox id="error-indeterminate" checked="indeterminate" error />
        </div>
      </div>

      <div className="space-y-3">
        <p className="text-sm font-medium">Disabled States</p>
        <div className="flex items-center gap-6">
          <div className="flex items-center space-x-2">
            <Checkbox id="disabled-unchecked" disabled />
            <Label
              htmlFor="disabled-unchecked"
              className="text-muted-foreground"
            >
              Disabled unchecked
            </Label>
          </div>
          <div className="flex items-center space-x-2">
            <Checkbox id="disabled-checked" disabled checked />
            <Label htmlFor="disabled-checked" className="text-muted-foreground">
              Disabled checked
            </Label>
          </div>
          <div className="flex items-center space-x-2">
            <Checkbox id="disabled-readonly" readOnly checked />
            <Label
              htmlFor="disabled-readonly"
              className="text-muted-foreground"
            >
              Readonly checked
            </Label>
          </div>
        </div>
      </div>
    </div>
  );
}

const statesCode = `import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"

export function CheckboxStates() {
  return (
    <div className="space-y-6">
      {/* Loading State */}
      <div className="space-y-3">
        <p className="text-sm font-medium">Loading State</p>
        <div className="flex items-center gap-6">
          <Checkbox loading />
          <Checkbox checked loading />
          <Checkbox checked="indeterminate" loading />
        </div>
      </div>

      {/* Error State */}
      <div className="space-y-3">
        <p className="text-sm font-medium">Error State</p>
        <div className="flex items-center gap-6">
          <Checkbox error />
          <Checkbox checked error />
          <Checkbox checked="indeterminate" error />
        </div>
      </div>

      {/* Disabled States */}
      <div className="space-y-3">
        <p className="text-sm font-medium">Disabled States</p>
        <div className="flex items-center gap-6">
          <div className="flex items-center space-x-2">
            <Checkbox id="disabled-unchecked" disabled />
            <Label htmlFor="disabled-unchecked">Disabled unchecked</Label>
          </div>
          <div className="flex items-center space-x-2">
            <Checkbox id="disabled-checked" disabled checked />
            <Label htmlFor="disabled-checked">Disabled checked</Label>
          </div>
          <div className="flex items-center space-x-2">
            <Checkbox id="readonly" readOnly checked />
            <Label htmlFor="readonly">Readonly checked</Label>
          </div>
        </div>
      </div>
    </div>
  )
}`;

function WithLabelDemo() {
  return (
    <div className="space-y-3 max-w-md">
      <CheckboxWithLabel
        label="Enable notifications"
        description="Receive push notifications on your device"
      />
      <CheckboxWithLabel
        label="Marketing emails"
        description="Get updates about new features"
        checked
      />
      <CheckboxWithLabel
        label="With error"
        description="This checkbox has an error state"
        error
      />
      <CheckboxWithLabel
        label="Loading state"
        description="When processing a request"
        loading
      />
    </div>
  );
}

const withLabelCode = `import { CheckboxWithLabel } from "@/components/ui/checkbox"

export function WithLabelDemo() {
  return (
    <div className="space-y-3 max-w-md">
      <CheckboxWithLabel
        label="Enable notifications"
        description="Receive push notifications on your device"
      />
      <CheckboxWithLabel
        label="Marketing emails"
        description="Get updates about new features"
        checked
      />
      <CheckboxWithLabel
        label="With error"
        description="This checkbox has an error state"
        error
      />
      <CheckboxWithLabel
        label="Loading state"
        description="When processing a request"
        loading
      />
    </div>
  )
}`;

function GroupDemo() {
  const [groupValue, setGroupValue] = React.useState<string[]>(["banana"]);

  const fruitOptions = [
    { value: "apple", label: "Apple", description: "A sweet red fruit" },
    { value: "banana", label: "Banana", description: "A yellow curved fruit" },
    { value: "orange", label: "Orange", description: "A citrus fruit" },
    { value: "grape", label: "Grape", disabled: true },
  ];

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <p className="text-sm font-medium">Vertical Group with Select All</p>
        <div className="max-w-md">
          <CheckboxGroup
            label="Select your favorite fruits"
            description="Choose one or more options"
            options={fruitOptions}
            value={groupValue}
            onChange={setGroupValue}
            showSelectAll
            selectAllLabel="Select all fruits"
          />
        </div>
        <output className="block text-sm text-muted-foreground">
          Selected: {groupValue.join(", ") || "None"}
        </output>
      </div>

      <div className="space-y-4">
        <p className="text-sm font-medium">Horizontal Group</p>
        <div className="max-w-lg">
          <CheckboxGroup
            options={[
              { value: "react", label: "React" },
              { value: "vue", label: "Vue" },
              { value: "angular", label: "Angular" },
              { value: "svelte", label: "Svelte" },
            ]}
            orientation="horizontal"
          />
        </div>
      </div>
    </div>
  );
}

const groupCode = `import { useState } from "react"
import { CheckboxGroup } from "@/components/ui/checkbox"

export function CheckboxGroupDemo() {
  const [groupValue, setGroupValue] = useState<string[]>(["banana"])

  const fruitOptions = [
    { value: "apple", label: "Apple", description: "A sweet red fruit" },
    { value: "banana", label: "Banana", description: "A yellow curved fruit" },
    { value: "orange", label: "Orange", description: "A citrus fruit" },
    { value: "grape", label: "Grape", disabled: true },
  ]

  return (
    <div className="space-y-8">
      {/* Vertical Group with Select All */}
      <div className="max-w-md">
        <CheckboxGroup
          label="Select your favorite fruits"
          description="Choose one or more options"
          options={fruitOptions}
          value={groupValue}
          onChange={setGroupValue}
          showSelectAll
          selectAllLabel="Select all fruits"
        />
      </div>
      <p>Selected: {groupValue.join(", ") || "None"}</p>

      {/* Horizontal Group */}
      <div className="max-w-lg">
        <CheckboxGroup
          options={[
            { value: "react", label: "React" },
            { value: "vue", label: "Vue" },
            { value: "angular", label: "Angular" },
            { value: "svelte", label: "Svelte" },
          ]}
          orientation="horizontal"
        />
      </div>
    </div>
  )
}`;

function CardDemo() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-2xl">
      <CheckboxCard
        label="Mobile App"
        description="iOS and Android applications"
        icon={<IconDeviceMobile className="h-5 w-5" aria-hidden="true" />}
        variant="outline"
      />
      <CheckboxCard
        label="Settings"
        description="Configure application preferences"
        icon={<IconSettings className="h-5 w-5" aria-hidden="true" />}
        variant="outline"
        checked
      />
      <CheckboxCard
        label="User Profile"
        description="Manage account settings"
        icon={<IconUser className="h-5 w-5" aria-hidden="true" />}
        variant="outline"
        disabled
      />
      <CheckboxCard
        label="Security"
        description="Two-factor authentication"
        icon={<IconShield className="h-5 w-5" aria-hidden="true" />}
        variant="outline"
        error
      />
    </div>
  );
}

const cardCode = `import { CheckboxCard } from "@/components/ui/checkbox"
import {
  IconDeviceMobile,
  IconSettings,
  IconUser,
  IconShield,
} from "@tabler/icons-react"

export function CheckboxCardDemo() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-2xl">
      <CheckboxCard
        label="Mobile App"
        description="iOS and Android applications"
        icon={<IconDeviceMobile className="h-5 w-5" />}
        variant="outline"
      />
      <CheckboxCard
        label="Settings"
        description="Configure application preferences"
        icon={<IconSettings className="h-5 w-5" />}
        variant="outline"
        checked
      />
      <CheckboxCard
        label="User Profile"
        description="Manage account settings"
        icon={<IconUser className="h-5 w-5" />}
        variant="outline"
        disabled
      />
      <CheckboxCard
        label="Security"
        description="Two-factor authentication"
        icon={<IconShield className="h-5 w-5" />}
        variant="outline"
        error
      />
    </div>
  )
}`;

function KiraDemo() {
  const [fruits, setFruits] = React.useState<string[]>(["apple"]);

  return (
    <div className="flex flex-col gap-6 max-w-md">
      <KiraCheckbox
        mode="checkbox"
        variant="soft"
        color="success"
        defaultChecked
      />
      <KiraCheckbox
        mode="label"
        label="Enable notifications"
        description="One prop-driven API — switch modes without new imports."
      />
      <KiraCheckbox
        mode="group"
        label="Fruits"
        options={[
          { value: "apple", label: "Apple" },
          { value: "banana", label: "Banana" },
          { value: "orange", label: "Orange" },
        ]}
        value={fruits}
        onChange={setFruits}
        showSelectAll
        showProgress
      />
    </div>
  );
}

const kiraCode = `import { KiraCheckbox } from "@/components/ui/checkbox"

// One component, four modes — driven by \`mode\`
<KiraCheckbox mode="checkbox" variant="soft" color="success" defaultChecked />
<KiraCheckbox mode="label" label="Enable notifications" description="…" />
<KiraCheckbox mode="card" label="Mobile App" icon={<IconDeviceMobile />} />
<KiraCheckbox
  mode="group"
  label="Fruits"
  options={[{ value: "apple", label: "Apple" }]}
  value={fruits}
  onChange={setFruits}
  showSelectAll
  showProgress
/>`;

function LoadingDemo() {
  return (
    <div className="flex flex-col gap-4">
      <CheckboxWithLabel
        label="Saving preference…"
        description="Spinner blocks toggling until resolved."
        loading
      />
      <div className="flex items-center gap-3">
        <Checkbox loading aria-label="Loading default checkbox" />
        <Checkbox
          loading
          variant="outline"
          size="lg"
          aria-label="Loading large outline checkbox"
        />
      </div>
      <CheckboxCard
        label="Provisioning"
        description="Async state on a card."
        icon={<IconSettings className="h-5 w-5" aria-hidden="true" />}
        variant="outline"
        loading
      />
    </div>
  );
}

const loadingCode = `import { Checkbox, CheckboxWithLabel } from "@/components/ui/checkbox"

// \`loading\` shows a spinner in the indicator and blocks toggling
<CheckboxWithLabel label="Saving preference…" loading />
<Checkbox loading variant="outline" size="lg" />`;

function DisabledReasonDemo() {
  return (
    <div className="flex flex-col gap-4">
      <CheckboxWithLabel
        label="Delete account"
        description="Hover the box — a tooltip explains why it's locked."
        disabled
        disabledReason="Requires an admin role"
      />
      <CheckboxCard
        label="Enterprise SSO"
        description="Available on the Team plan."
        icon={<IconLock className="h-5 w-5" aria-hidden="true" />}
        variant="outline"
        disabled
        disabledReason="Upgrade to unlock"
      />
    </div>
  );
}

const disabledReasonCode = `import { CheckboxWithLabel } from "@/components/ui/checkbox"

// \`disabledReason\` wraps a disabled box in a tooltip
<CheckboxWithLabel
  label="Delete account"
  disabled
  disabledReason="Requires an admin role"
/>`;

function OptimisticDemo() {
  const [bookmarked, setBookmarked] = React.useState(false);
  const [liked, setLiked] = React.useState(false);

  return (
    <div className="flex flex-col gap-4 max-w-md">
      {/* Optimistic contract: `checked` only changes when onCommit resolves.
          Flip it on — the server rejects, the card reverts + toasts. */}
      <CheckboxCard
        label="Save to bookmarks"
        description="Flip it on — the server rejects it and the card rolls back with a toast."
        icon={<IconBookmark className="h-5 w-5" aria-hidden="true" />}
        variant="outline"
        checked={bookmarked}
        onCheckedChange={(c) => setBookmarked(c === true)}
        optimistic
        onCommit={commitBookmark}
        commitErrorTitle="Couldn't save bookmark"
      />
      <CheckboxCard
        label="Like this post"
        description="This one commits cleanly — instant flip, no rollback."
        icon={<IconHeart className="h-5 w-5" aria-hidden="true" />}
        variant="outline"
        checked={liked}
        onCheckedChange={(c) => setLiked(c === true)}
        optimistic
        onCommit={async (next) => {
          await new Promise<void>((resolve) => {
            setTimeout(resolve, 900);
          });

          return next;
        }}
      />
    </div>
  );
}

const optimisticCode = `import { useState } from "react"
import { CheckboxCard } from "@/components/ui/checkbox"

export function OptimisticCardDemo() {
  const [bookmarked, setBookmarked] = useState(false)

  return (
    <CheckboxCard
      label="Save to bookmarks"
      checked={bookmarked}
      onCheckedChange={(c) => setBookmarked(c === true)}
      optimistic
      onCommit={async (next) => {
        await api.bookmarks.set(next)
        // resolve → onCheckedChange commits the new state
        // reject → card reverts + toast
      }}
      commitErrorTitle="Couldn't save bookmark"
    />
  )
}`;

function StressDemo() {
  return (
    <div className="max-w-xs space-y-4">
      <CheckboxWithLabel
        label="Enable automated weekly compliance and security audit digest emails across all workspaces"
        description="Long label and description wrap cleanly inside a max-w-xs column without overflowing."
      />
      <CheckboxWithLabel
        label="Locked organization policy"
        description=""
        disabled
        disabledReason="Managed by workspace administrator"
      />
      <CheckboxGroup
        label="Narrow group with long labels and disabled option"
        options={stressGroupOptions}
        defaultValue={["audit"]}
        showSelectAll
        showProgress
      />
      <CheckboxCard
        label="Enterprise single sign-on provisioning with SCIM directory sync"
        description="Disabled card inside a narrow container."
        icon={<IconLock className="h-5 w-5" aria-hidden="true" />}
        variant="outline"
        disabled
      />
    </div>
  );
}

const stressCode = `import { CheckboxWithLabel, CheckboxGroup, CheckboxCard } from "@/components/ui/checkbox"
import { IconLock } from "@tabler/icons-react"

// Long labels, empty descriptions, and disabled states inside a narrow container
<div className="max-w-xs space-y-4">
  <CheckboxWithLabel
    label="Enable automated weekly compliance and security audit digest emails across all workspaces"
    description="Long label and description wrap cleanly inside a max-w-xs column."
  />
  <CheckboxWithLabel
    label="Locked organization policy"
    description=""
    disabled
    disabledReason="Managed by workspace administrator"
  />
  <CheckboxGroup
    label="Narrow group with long labels and disabled option"
    options={stressGroupOptions}
    defaultValue={["audit"]}
    showSelectAll
    showProgress
  />
  <CheckboxCard
    label="Enterprise single sign-on provisioning with SCIM directory sync"
    description="Disabled card inside a narrow container."
    icon={<IconLock className="h-5 w-5" aria-hidden="true" />}
    variant="outline"
    disabled
  />
</div>`;

const usageCode = `import {
  Checkbox,
  CheckboxWithLabel,
  CheckboxGroup,
  CheckboxCard,
  KiraCheckbox,
} from "@/components/ui/checkbox"

// Basic checkbox
<Checkbox id="terms" />

// Loading (spinner blocks toggling) and disabled-with-reason
<Checkbox loading />
<CheckboxWithLabel label="Delete" disabled disabledReason="Admin only" />

// KiraCheckbox — one prop-driven API, four modes
<KiraCheckbox mode="checkbox" variant="soft" color="success" defaultChecked />
<KiraCheckbox mode="label" label="Enable notifications" description="…" />
<KiraCheckbox mode="group" options={fruitOptions} showSelectAll showProgress />

// With variants and colors
<Checkbox variant="outline" color="success" size="lg" checked />

// Checkbox with label and description
<CheckboxWithLabel
  label="Enable notifications"
  description="Receive push notifications"
  error
  loading
/>

// Checkbox group with select all
<CheckboxGroup
  label="Select fruits"
  options={[
    { value: "apple", label: "Apple" },
    { value: "banana", label: "Banana" },
  ]}
  value={selectedFruits}
  onChange={setSelectedFruits}
  showSelectAll
/>

// Card style checkbox
<CheckboxCard
  label="Mobile App"
  description="iOS and Android"
  icon={<IconDeviceMobile />}
/>`;

export default function CheckboxPage() {
  return (
    <ComponentPage>
      <PageHeader
        title="Checkbox"
        version="v2.3.2"
        description="A control that allows the user to toggle between checked and unchecked states with support for variants, colors, indeterminate state, and more."
      />

      <FeatureGrid
        features={checkboxPageFeatures}
        description="Accessible checkbox primitives and composed selection patterns."
      />

      <DemoTabs tabs={checkboxPageDemoTabs} defaultValue="kira" />

      <KeyboardShortcuts
        shortcuts={checkboxPageShortcuts}
        description="Native checkbox keyboard interactions inherited from Base UI."
      />

      <UsageBlock
        code={usageCode}
        title="Usage"
        description="Import and use the checkbox components in your application."
        notes={[
          {
            label: "KiraCheckbox",
            body: "Use KiraCheckbox with mode set to checkbox, label, card, or group when you want a single prop-driven entry point.",
          },
          {
            label: "Optimistic CheckboxCard",
            body: "Pass optimistic, checked, onCheckedChange, and an async onCommit handler to flip immediately and roll back with a toast on failure.",
          },
        ]}
      />

      <APIReference
        sections={checkboxPageAPISections}
        description="Props, types, and defaults for each exported Checkbox component."
      />

      <Changelog
        entries={checkboxPageChangelogEntries}
        title="Changelog"
        description="Version history and release notes for Checkbox."
      />
    </ComponentPage>
  );
}

// Static demo metadata stays co-located at the bottom, typed via satisfies.
const stressGroupOptions = [
  {
    value: "audit",
    label:
      "Automated audit log retention and quarterly export verification policy",
    description: "",
  },
  {
    value: "alerts",
    label: "Real-time anomaly alerts for privileged role grants",
  },
  {
    value: "legacy",
    label: "Legacy API key fallback (disabled by security baseline)",
    disabled: true,
  },
] satisfies ReactComponentProps<typeof CheckboxGroup>["options"];

const checkboxPageFeatures = [
  {
    title: "Accessible",
    description:
      "Full WAI-ARIA compliance with proper roles, keyboard navigation, and screen reader support.",
    icon: <IconAccessible className="h-4 w-4" aria-hidden="true" />,
  },
  {
    title: "Customizable",
    description:
      "Multiple variants (default, outline, filled, soft), sizes, colors, and custom icons.",
    icon: <IconPalette className="h-4 w-4" aria-hidden="true" />,
  },
  {
    title: "Composable",
    description:
      "Use standalone or with CheckboxWithLabel, CheckboxGroup, or CheckboxCard components.",
    icon: <IconCheck className="h-4 w-4" aria-hidden="true" />,
  },
] satisfies ReactComponentProps<typeof FeatureGrid>["features"];

const checkboxPageDemoTabs = [
  {
    value: "kira",
    label: "KiraCheckbox",
    group: "KiraCheckbox",
    demo: (
      <DemoWrapper
        title="KiraCheckbox"
        description="One prop-driven API for all four modes: checkbox, label, card, group."
        code={kiraCode}
      >
        <KiraDemo />
      </DemoWrapper>
    ),
  },
  {
    value: "basic",
    label: "Basic",
    group: "Core",
    demo: (
      <DemoWrapper
        title="Basic Checkbox"
        description="Simple checkbox with a label using the Checkbox component."
        code={basicCode}
      >
        <BasicDemo />
      </DemoWrapper>
    ),
  },
  {
    value: "withlabel",
    label: "WithLabel",
    group: "Core",
    demo: (
      <DemoWrapper
        title="CheckboxWithLabel"
        description="A convenience wrapper with built-in label and description support."
        code={withLabelCode}
      >
        <WithLabelDemo />
      </DemoWrapper>
    ),
  },
  {
    value: "group",
    label: "Group",
    group: "Core",
    demo: (
      <DemoWrapper
        title="CheckboxGroup"
        description="Grouped checkboxes with optional select-all functionality."
        code={groupCode}
      >
        <GroupDemo />
      </DemoWrapper>
    ),
  },
  {
    value: "card",
    label: "Card",
    group: "Core",
    demo: (
      <DemoWrapper
        title="CheckboxCard"
        description="Card-style selectable checkbox with icon and description support."
        code={cardCode}
      >
        <CardDemo />
      </DemoWrapper>
    ),
  },
  {
    value: "sizes",
    label: "Sizes",
    group: "Variants",
    demo: (
      <DemoWrapper
        title="Size Variants"
        description="Available in small, default, and large sizes."
        code={sizesCode}
      >
        <SizesDemo />
      </DemoWrapper>
    ),
  },
  {
    value: "styles",
    label: "Styles",
    group: "Variants",
    demo: (
      <DemoWrapper
        title="Style Variants"
        description="Choose from default, outline, filled, or soft visual styles."
        code={stylesCode}
      >
        <StylesDemo />
      </DemoWrapper>
    ),
  },
  {
    value: "colors",
    label: "Colors",
    group: "Variants",
    demo: (
      <DemoWrapper
        title="Color Variants"
        description="Semantic colors for success, destructive, and warning states."
        code={colorsCode}
      >
        <ColorsDemo />
      </DemoWrapper>
    ),
  },
  {
    value: "icons",
    label: "Icons",
    group: "Variants",
    demo: (
      <DemoWrapper
        title="Custom Icons"
        description="Replace the default checkmark with any custom icon."
        code={iconsCode}
      >
        <IconsDemo />
      </DemoWrapper>
    ),
  },
  {
    value: "states",
    label: "States",
    group: "Behavior",
    demo: (
      <DemoWrapper
        title="Loading, Error & Disabled States"
        description="Various interactive states for form feedback."
        code={statesCode}
      >
        <StatesDemo />
      </DemoWrapper>
    ),
  },
  {
    value: "loading",
    label: "Loading",
    group: "Behavior",
    demo: (
      <DemoWrapper
        title="Loading State"
        description="A spinner replaces the indicator and blocks toggling while async work runs."
        code={loadingCode}
      >
        <LoadingDemo />
      </DemoWrapper>
    ),
  },
  {
    value: "disabled-reason",
    label: "Disabled reason",
    group: "Behavior",
    demo: (
      <DemoWrapper
        title="Disabled Reason"
        description="Explain why a control is locked via an accessible tooltip on hover/focus."
        code={disabledReasonCode}
      >
        <DisabledReasonDemo />
      </DemoWrapper>
    ),
  },
  {
    value: "optimistic",
    label: "Optimistic",
    group: "Behavior",
    demo: (
      <DemoWrapper
        title="Optimistic toggle"
        description="Like/bookmark flips instantly; a rejected commit rolls the card back and toasts."
        code={optimisticCode}
      >
        <OptimisticDemo />
      </DemoWrapper>
    ),
  },
  {
    value: "stress",
    label: "Stress Cases",
    group: "Behavior",
    demo: (
      <DemoWrapper
        title="Stress Cases"
        description="Long labels, empty descriptions, and disabled states inside a narrow max-w-xs container."
        code={stressCode}
      >
        <StressDemo />
      </DemoWrapper>
    ),
  },
] satisfies ReactComponentProps<typeof DemoTabs>["tabs"];

const checkboxPageShortcuts = [
  { keys: "Space", description: "Toggle checkbox state" },
  {
    keys: "Enter",
    description: "Submit the surrounding form (native checkbox behavior)",
  },
  { keys: "Tab", description: "Move focus to next focusable element" },
  {
    keys: "Shift + Tab",
    description: "Move focus to previous focusable element",
  },
] satisfies ReactComponentProps<typeof KeyboardShortcuts>["shortcuts"];

const checkboxPageAPISections = [
  {
    title: "Checkbox",
    props: [
      {
        prop: "checked",
        type: 'boolean | "indeterminate"',
        default: "-",
        description: "Controlled checked state of the checkbox.",
      },
      {
        prop: "defaultChecked",
        type: "boolean",
        default: "-",
        description: "Initial checked state when uncontrolled.",
      },
      {
        prop: "onCheckedChange",
        type: "(checked: boolean, eventDetails: CheckedChangeDetails) => void",
        default: "-",
        description:
          "Callback when the checked state changes (emits booleans; indeterminate is input-only).",
      },
      {
        prop: "variant",
        type: '"default" | "outline" | "filled" | "soft"',
        default: '"default"',
        description: "Visual style variant of the checkbox.",
      },
      {
        prop: "size",
        type: '"sm" | "default" | "lg"',
        default: '"default"',
        description: "Size of the checkbox.",
      },
      {
        prop: "color",
        type: '"default" | "success" | "destructive" | "warning"',
        default: '"default"',
        description: "Color theme of the checkbox.",
      },
      {
        prop: "customIcon",
        type: "React.ReactNode",
        default: "-",
        description: "Custom icon to display when checked.",
      },
      {
        prop: "loading",
        type: "boolean",
        default: "false",
        description: "Shows a loading spinner and blocks toggling.",
      },
      {
        prop: "error",
        type: "boolean",
        default: "false",
        description: "Shows error styling via aria-invalid.",
      },
      {
        prop: "disabled",
        type: "boolean",
        default: "false",
        description: "Disables the checkbox.",
      },
      {
        prop: "disabledReason",
        type: "React.ReactNode",
        default: "-",
        description:
          "When disabled, shown in a tooltip and exposed to screen readers.",
      },
      {
        prop: "readOnly",
        type: "boolean",
        default: "false",
        description: "Makes the checkbox read-only.",
      },
      {
        prop: "wrapperClassName",
        type: "string",
        default: "-",
        description: "Additional classes for the outer ripple/box wrapper.",
      },
    ],
  },
  {
    title: "CheckboxWithLabel",
    props: [
      {
        prop: "label",
        type: "string",
        default: "-",
        description: "The label text for the checkbox.",
      },
      {
        prop: "description",
        type: "string",
        default: "-",
        description: "Optional description text for the checkbox.",
      },
      {
        prop: "labelPlacement",
        type: '"right" | "left"',
        default: '"right"',
        description: "Placement of the label relative to the checkbox.",
      },
      {
        prop: "...CheckboxProps",
        type: "-",
        default: "-",
        description: "Inherits all Checkbox props.",
      },
    ],
  },
  {
    title: "CheckboxGroup",
    props: [
      {
        prop: "options",
        type: "CheckboxGroupOption[]",
        default: "-",
        description:
          "Array of checkbox options with value, label, description, and disabled.",
      },
      {
        prop: "value",
        type: "string[]",
        default: "-",
        description: "Array of selected values (controlled).",
      },
      {
        prop: "defaultValue",
        type: "string[]",
        default: "-",
        description: "Initial selected values (uncontrolled).",
      },
      {
        prop: "onChange",
        type: "(value: string[], eventDetails: CheckboxGroup.ChangeEventDetails) => void",
        default: "-",
        description: "Callback when selection changes.",
      },
      {
        prop: "name",
        type: "string",
        default: "-",
        description:
          "Shared form field name; each checked option submits its value.",
      },
      {
        prop: "orientation",
        type: '"vertical" | "horizontal"',
        default: '"vertical"',
        description: "Layout direction of the group.",
      },
      {
        prop: "showSelectAll",
        type: "boolean",
        default: "false",
        description: "Show a select all parent checkbox.",
      },
      {
        prop: "selectAllLabel",
        type: "string",
        default: '"Select all"',
        description: "Label for the select all checkbox.",
      },
      {
        prop: "showProgress",
        type: "boolean",
        default: "false",
        description: 'Show a live "n/total selected" indicator.',
      },
      {
        prop: "label",
        type: "string",
        default: "-",
        description: "Group label.",
      },
      {
        prop: "description",
        type: "string",
        default: "-",
        description: "Group description.",
      },
      {
        prop: "size / variant / color / disabled / error",
        type: "CheckboxSize / CheckboxVariant / CheckboxColor / boolean / boolean",
        default: '"default" / "default" / "default" / false / false',
        description: "Shared styling and state forwarded to all options.",
      },
    ],
  },
  {
    title: "CheckboxCard",
    props: [
      {
        prop: "label",
        type: "string",
        default: "-",
        description: "The card label text.",
      },
      {
        prop: "description",
        type: "string",
        default: "-",
        description: "Optional description text.",
      },
      {
        prop: "icon",
        type: "React.ReactNode",
        default: "-",
        description: "Icon to display in the card.",
      },
      {
        prop: "showIndicator",
        type: "boolean",
        default: "true",
        description: "Render the checkbox box inside the card.",
      },
      {
        prop: "optimistic",
        type: "boolean",
        default: "false",
        description:
          "Flip instantly on click; requires checked + onCheckedChange + onCommit.",
      },
      {
        prop: "onCommit",
        type: "(checked: boolean) => Promise<unknown>",
        default: "-",
        description:
          "Async commit for optimistic mode; rejection rolls the card back and toasts.",
      },
      {
        prop: "commitErrorTitle",
        type: "React.ReactNode",
        default: "-",
        description: "Title of the rollback toast.",
      },
      {
        prop: "...CheckboxProps",
        type: "-",
        default: "-",
        description: "Inherits all Checkbox props except customIcon.",
      },
    ],
  },
  {
    title: "KiraCheckbox",
    props: [
      {
        prop: "mode",
        type: '"checkbox" | "label" | "card" | "group"',
        default: '"checkbox"',
        description:
          "Selects which underlying component renders; remaining props are those of the chosen mode.",
      },
    ],
  },
] satisfies ReactComponentProps<typeof APIReference>["sections"];

// Static demo metadata stays co-located and follows its source constants.
const checkboxPageChangelogEntries = [
  {
    version: "2.3.2",
    date: "9 December 2026",
    changes: [
      {
        type: "fixed",
        title: "Optimistic indeterminate state and aria-busy forwarding",
        description:
          "Used useOptimisticCommit's optimisticValue with singleFlight in CheckboxCard so toggling from indeterminate shows the pending target state accurately, and preserved caller aria-busy on Checkbox when loading is false.",
      },
    ],
  },
  {
    version: "2.3.1",
    date: "26 November 2026",
    changes: [
      {
        type: "changed",
        title: "CSS toggle motion and shared useOptimisticCommit seam",
        description:
          "Removed gsap/@gsap/react and direct toast imports; toggle feedback now uses CSS/WAAPI (animate-checkbox-ripple) and CheckboxCard optimistic commits route through useOptimisticCommit.",
      },
      {
        type: "fixed",
        title: "Focus ring at full strength",
        description:
          "focus-visible now paints ring-[3px] ring-ring rather than ring-ring/50; the 50% halo fell to 1.63–2.82:1 against the page, below WCAG 1.4.11. The checked box inherits the retuned default-theme primary pair.",
      },
    ],
  },
  {
    version: "2.3.0",
    date: "18 November 2026",
    changes: [
      {
        type: "changed",
        title: "Label and group gaps tightened to gap-2",
        description:
          "Checkbox label wrappers, CheckboxGroup stacks, option rows and the card variant now use gap-2 (8px) instead of gap-3, matching the icon↔label and sibling-control gap tiers.",
      },
    ],
  },
  {
    version: "2.2.0",
    date: "22 October 2026",
    changes: [
      {
        type: "added",
        title: "Optimistic toggle (CheckboxCard)",
        description:
          "`optimistic` + `onCommit` flip the card instantly via React 19 useOptimistic; a rejected commit rolls back and toasts.",
      },
      {
        type: "changed",
        title: "WCAG 2.5.8 hit area",
        description:
          "The 16/20px boxes now get a 24px+ pointer target via an expanded ::after hit area (stock registry pattern).",
      },
      {
        type: "changed",
        title: "Focus ring + error styling consolidated",
        description:
          "Focus ring matches the button exemplar (ring-[3px] ring-ring/50); invalid styling keys off aria-invalid (Base UI emits both data-invalid and aria-invalid).",
      },
    ],
  },
  {
    version: "2.0.0",
    date: "22 July 2026",
    changes: [
      {
        type: "added",
        title: "KiraCheckbox mega-component",
        description:
          "One prop-driven API covering checkbox, label, card, and group modes.",
      },
      {
        type: "added",
        title: "Loading state",
        description:
          "`loading` shows a spinner in the indicator and blocks toggling.",
      },
      {
        type: "added",
        title: "Disabled reason tooltip",
        description:
          "`disabledReason` wraps a disabled control in an accessible tooltip.",
      },
      {
        type: "added",
        title: "Group progress indicator",
        description:
          "CheckboxGroup `showProgress` renders a live n/total selected count.",
      },
      {
        type: "changed",
        title: "Reduced-motion gating",
        description: "Indicator animation is gated behind useReducedMotion().",
      },
    ],
  },
] satisfies ReactComponentProps<typeof Changelog>["entries"];

const commitBookmark = async (next: boolean) => {
  // Simulated server round-trip: resolves or rejects.
  await new Promise<void>((resolve, reject) => {
    setTimeout(() => {
      if (next) reject(new Error("server says no"));
      else resolve();
    }, 900);
  });

  return next;
};
