import type { ComponentProps as ReactComponentProps } from "react";
import { useState } from "react";
import {
  Input,
  NumericInput,
  InputWithSpinner,
  CurrencyInput,
  PercentageInput,
  DecimalInput,
  SearchInput,
  PasswordInput,
  TagInput,
} from "@/components/ui/input";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { OTPInput } from "@/components/ui/otp-input";
import { Rating, RatingDisplay } from "@/components/ui/rating";
import { KiraSelect } from "@/components/ui/select";
import { SimpleTooltip } from "@/components/ui/tooltip";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  IconCurrencyDollar,
  IconPercentage,
  IconAt,
  IconLock,
  IconSearch,
  IconSend,
  IconCheck,
  IconHeart,
  IconHeartFilled,
  IconFlame,
  IconMoodSmile,
} from "@tabler/icons-react";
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

const basicCode = `import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export function BasicInputDemo() {
  return (
    <div className="space-y-4">
      <Input placeholder="Enter text..." />
      <Input type="email" placeholder="Email address" />
      <Input type="password" placeholder="Password" />
      
      {/* Size Variants */}
      <div className="space-y-2">
        <Label>Extra Small (xs)</Label>
        <Input size="xs" placeholder="Extra small input" />
      </div>
      <div className="space-y-2">
        <Label>Small (sm)</Label>
        <Input size="sm" placeholder="Small input" />
      </div>
      <div className="space-y-2">
        <Label>Default</Label>
        <Input placeholder="Default input" />
      </div>
      <div className="space-y-2">
        <Label>Large (lg)</Label>
        <Input size="lg" placeholder="Large input" />
      </div>
      <div className="space-y-2">
        <Label>Extra Large (xl)</Label>
        <Input size="xl" placeholder="Extra large input" />
      </div>
    </div>
  )
}`;

const numericCode = `import { NumericInput } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export function NumericInputDemo() {
  const [value, setValue] = useState(5)
  
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label>With Buttons</Label>
        <NumericInput
          value={value}
          onValueChange={setValue}
          min={0}
          max={10}
        />
      </div>
      <div className="space-y-2">
        <Label>Without Buttons</Label>
        <NumericInput
          value={value}
          onValueChange={setValue}
          showButtons={false}
        />
      </div>
      <div className="space-y-2">
        <Label>Step = 0.1</Label>
        <NumericInput
          value={1.5}
          onValueChange={() => {}}
          step={0.1}
          min={0}
          max={5}
        />
      </div>
      <div className="space-y-2">
        <Label>Scrub</Label>
        <NumericInput value={5} onValueChange={setValue} scrub />
      </div>
    </div>
  )
}`;

const formattedCode = `import { CurrencyInput, PercentageInput, DecimalInput } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export function FormattedInputDemo() {
  const [currency, setCurrency] = useState<number | null>(1234.56)
  const [percentage, setPercentage] = useState<number | null>(12.5)
  const [decimal, setDecimal] = useState<number | null>(98765.43)
  
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label>Currency (auto decimal + locale format)</Label>
        <CurrencyInput
          value={currency}
          onChange={setCurrency}
          currency="IDR"
        />
      </div>
      <div className="space-y-2">
        <Label>Percentage (auto decimal + % suffix)</Label>
        <PercentageInput
          value={percentage}
          onChange={setPercentage}
        />
      </div>
      <div className="space-y-2">
        <Label>Decimal (fixed fraction digits)</Label>
        <DecimalInput
          value={decimal}
          onChange={setDecimal}
          fractionDigits={3}
        />
      </div>
    </div>
  )
}`;

const prefixSuffixCode = `import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { IconCurrencyDollar, IconPercentage, IconAt, IconSearch } from "@tabler/icons-react"

export function PrefixSuffixDemo() {
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label>Currency Input</Label>
        <Input
          prefix={<IconCurrencyDollar className="h-4 w-4" />}
          placeholder="0.00"
        />
      </div>
      <div className="space-y-2">
        <Label>Percentage Input</Label>
        <Input
          suffix={<IconPercentage className="h-4 w-4" />}
          placeholder="0"
        />
      </div>
      <div className="space-y-2">
        <Label>Email Input</Label>
        <Input
          prefix={<IconAt className="h-4 w-4" />}
          type="email"
          placeholder="username"
          suffix="@example.com"
        />
      </div>
      <div className="space-y-2">
        <Label>Phone Number</Label>
        <Input prefix="+1" type="tel" placeholder="(555) 000-0000" />
      </div>
    </div>
  )
}`;

const compositesCode = `import { Input, InputWithSpinner } from "@/components/ui/input"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group"
import { KiraSelect } from "@/components/ui/select"
import { SimpleTooltip } from "@/components/ui/tooltip"
import { Label } from "@/components/ui/label"
import { IconSend } from "@tabler/icons-react"

export function InputCompositesDemo() {
  const [isLoading, setIsLoading] = useState(false)
  
  return (
    <div className="space-y-6">
      {/* Field + Input */}
      <Field>
        <FieldLabel>Email Address</FieldLabel>
        <Input placeholder="name@example.com" type="email" />
        <FieldDescription>We'll never share your email.</FieldDescription>
      </Field>
      
      {/* InputGroup with Button */}
      <InputGroup>
        <InputGroupInput placeholder="Enter your email" />
        <InputGroupAddon align="inline-end">
          <InputGroupButton onClick={() => alert("Subscribed!")}>
            <IconSend className="w-4 h-4" aria-hidden="true" />
            Subscribe
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
      
      {/* Input with Spinner */}
      <InputWithSpinner
        placeholder="Searching..."
        isLoading={isLoading}
      />
      
      {/* Input with Tooltip */}
      <SimpleTooltip content="This field is required">
        <Input placeholder="Hover for help" />
      </SimpleTooltip>
      
      {/* Input with Select */}
      <div className="flex">
        <KiraSelect
          options={[
            { value: "+1", label: "+1" },
            { value: "+44", label: "+44" },
          ]}
          defaultValue="+1"
          variant="ghost"
          className="w-28 shrink-0 rounded-l-lg rounded-r-none border-r-0 border-input"
          aria-label="Country code"
        />
        <Input className="flex-1 rounded-l-none" placeholder="Phone number" />
      </div>
      
      {/* Input Cluster */}
      <div className="space-y-2">
        <Label>Date Range</Label>
        <div className="flex">
          <Input type="date" placeholder="Start date" className="rounded-r-none" />
          <Input type="date" placeholder="End date" className="rounded-l-none border-l-0" />
        </div>
      </div>
    </div>
  )
}`;

const searchActionsCode = `import { Input, SearchInput } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export function SearchActionsDemo() {
  const [searchValue, setSearchValue] = useState("")
  const [isSearching, setIsSearching] = useState(false)
  const [clearableValue, setClearableValue] = useState("Type to clear me")
  
  return (
    <div className="space-y-6">
      {/* Debounced Search */}
      <div className="space-y-2">
        <Label>Debounced Search</Label>
        <SearchInput
          value={searchValue}
          onChange={setSearchValue}
          onSearch={(v) => {
            setIsSearching(true)
            console.log("Searching:", v)
            setTimeout(() => setIsSearching(false), 1000)
          }}
          isLoading={isSearching}
          debounceMs={500}
        />
      </div>
      
      {/* Clearable Input */}
      <div className="space-y-2">
        <Label>Clearable (Controlled)</Label>
        <Input
          value={clearableValue}
          onChange={(e) => setClearableValue(e.target.value)}
          onClear={() => setClearableValue("")}
          showClear
          placeholder="Type something..."
        />
      </div>
      
      {/* Copy Input */}
      <div className="space-y-2">
        <Label>Shareable Link</Label>
        <Input
          value="https://example.com/share/abc123"
          onCopySuccess={() => console.log("Copied!")}
          showCopy
          readOnly
        />
      </div>
    </div>
  )
}`;

const otpCode = `import { OTPInput } from "@/components/ui/otp-input"
import { Label } from "@/components/ui/label"

export function OTPInputDemo() {
  const [otpValue, setOtpValue] = useState("")
  
  return (
    <div className="space-y-6">
      {/* Basic OTP */}
      <div className="space-y-2">
        <Label>6-Digit Verification Code</Label>
        <OTPInput
          value={otpValue}
          onChange={setOtpValue}
          onComplete={(code) => console.log("OTP Complete:", code)}
        />
      </div>
      
      {/* Size Variants */}
      <div className="space-y-2">
        <Label>Small</Label>
        <OTPInput length={4} size="sm" />
      </div>
      
      {/* With Separator */}
      <div className="space-y-2">
        <Label>With Separator</Label>
        <OTPInput length={6} separatorAfter={2} gap="lg" />
      </div>
      
      {/* Masked (PIN) */}
      <div className="space-y-2">
        <Label>PIN Input (Masked)</Label>
        <OTPInput length={4} mask type="numeric" />
      </div>
    </div>
  )
}`;

const ratingCode = `import { Rating, RatingDisplay } from "@/components/ui/rating"
import { Label } from "@/components/ui/label"
import { IconHeartFilled, IconHeart } from "@tabler/icons-react"

export function RatingDemo() {
  const [rating, setRating] = useState(3.5)
  
  return (
    <div className="space-y-6">
      {/* Interactive Rating */}
      <div className="space-y-2">
        <Label>Interactive Rating</Label>
        <Rating
          value={rating}
          onChange={setRating}
          allowHalf
          showValue
        />
      </div>
      
      {/* Size Variants */}
      <div className="space-y-2">
        <Label>Size Variants</Label>
        <Rating defaultValue={4} size="sm" />
        <Rating defaultValue={4} />
        <Rating defaultValue={4} size="lg" />
      </div>
      
      {/* Custom Icons */}
      <div className="space-y-2">
        <Label>Hearts</Label>
        <Rating
          defaultValue={3}
          color="pink"
          filledIcon={<IconHeartFilled />}
          emptyIcon={<IconHeart />}
        />
      </div>
      
      {/* Rating Display */}
      <div className="space-y-2">
        <Label>Rating Display (Read-only)</Label>
        <RatingDisplay value={4.7} reviewCount={1234} />
      </div>
    </div>
  )
}`;

const usageCode = `import { 
  Input, 
  NumericInput,
} from "@/components/ui/input"
import { OTPInput } from "@/components/ui/otp-input"
import { Rating, RatingDisplay } from "@/components/ui/rating"

// Basic
<Input placeholder="Enter text..." />

// Numeric with buttons
<NumericInput value={5} onValueChange={setValue} min={0} max={10} />

// With prefix/suffix
<Input prefix="$" placeholder="0.00" />
<Input suffix="%" placeholder="0" />

// Clearable and copyable
<Input showClear onClear={() => setValue("")} />
<Input showCopy value="text-to-copy" readOnly />

// OTP Input
<OTPInput
  length={6}
  type="numeric"
  onComplete={(code) => console.log("OTP:", code)}
/>

// PIN Input (masked)
<OTPInput length={4} mask />

// Rating
<Rating 
  value={rating} 
  onChange={setRating} 
  allowHalf 
  showValue 
/>

// Rating Display (read-only with review count)
<RatingDisplay value={4.7} reviewCount={1234} />`;

function BasicDemo() {
  return (
    <div className="space-y-6">
      <div className="max-w-sm space-y-3">
        <Input placeholder="Enter text..." />
        <Input type="email" placeholder="Email address" />
        <Input type="password" placeholder="Password" />
      </div>
      <div className="max-w-sm space-y-4">
        <div className="space-y-2">
          <Label>Extra Small (xs)</Label>
          <Input size="xs" placeholder="Extra small input" />
          <Input
            size="xs"
            prefix={<IconSearch className="h-3 w-3" aria-hidden="true" />}
            placeholder="With prefix"
          />
        </div>
        <div className="space-y-2">
          <Label>Small (sm)</Label>
          <Input size="sm" placeholder="Small input" />
          <Input
            size="sm"
            prefix={<IconAt className="h-4 w-4" aria-hidden="true" />}
            placeholder="With prefix"
          />
        </div>
        <div className="space-y-2">
          <Label>Default</Label>
          <Input placeholder="Default input" />
          <Input
            prefix={
              <IconCurrencyDollar className="h-4 w-4" aria-hidden="true" />
            }
            placeholder="With prefix"
          />
        </div>
        <div className="space-y-2">
          <Label>Large (lg)</Label>
          <Input size="lg" placeholder="Large input" />
          <Input
            size="lg"
            prefix={
              <IconCurrencyDollar className="h-4 w-4" aria-hidden="true" />
            }
            suffix={<IconPercentage className="h-4 w-4" aria-hidden="true" />}
            placeholder="With prefix & suffix"
          />
        </div>
        <div className="space-y-2">
          <Label>Extra Large (xl)</Label>
          <Input size="xl" placeholder="Extra large input" />
          <Input
            size="xl"
            prefix={
              <IconCurrencyDollar className="h-4 w-4" aria-hidden="true" />
            }
            suffix={<IconPercentage className="h-4 w-4" aria-hidden="true" />}
            placeholder="With prefix & suffix"
          />
        </div>
      </div>
      <div className="max-w-sm space-y-3">
        <Label>Disabled States</Label>
        <Input placeholder="Disabled input" disabled />
        <Input prefix="$" placeholder="Disabled" disabled />
      </div>
    </div>
  );
}

function NumericDemo() {
  const [numericValue, setNumericValue] = useState<number | null>(5);

  return (
    <div className="space-y-4">
      <div className="max-w-40 space-y-2">
        <Label>With Buttons</Label>
        <NumericInput
          value={numericValue}
          onValueChange={setNumericValue}
          min={0}
          max={10}
        />
      </div>
      <div className="max-w-40 space-y-2">
        <Label>Without Buttons</Label>
        <NumericInput
          value={numericValue}
          onValueChange={setNumericValue}
          showButtons={false}
        />
      </div>
      <div className="max-w-40 space-y-2">
        <Label>Step = 0.1</Label>
        <NumericInput
          value={1.5}
          onValueChange={() => {}}
          step={0.1}
          min={0}
          max={5}
        />
      </div>
      <div className="max-w-40 space-y-2">
        <Label>Disabled</Label>
        <NumericInput value={5} onValueChange={() => {}} disabled />
      </div>
      <div className="max-w-40 space-y-2">
        <Label>Scrub + out-of-range typing clamps on blur</Label>
        <NumericInput
          value={numericValue}
          onValueChange={setNumericValue}
          min={0}
          max={10}
          scrub
        />
      </div>
    </div>
  );
}

function FormattedDemo() {
  const [currencyValue, setCurrencyValue] = useState<number | null>(1234.56);
  const [percentageValue, setPercentageValue] = useState<number | null>(12.5);
  const [decimalValue, setDecimalValue] = useState<number | null>(98_765.43);

  return (
    <div className="max-w-sm space-y-4">
      <div className="space-y-2">
        <Label>Currency (auto decimal + locale format)</Label>
        <CurrencyInput
          value={currencyValue}
          onChange={setCurrencyValue}
          currency="IDR"
        />
      </div>
      <div className="space-y-2">
        <Label>Percentage (auto decimal + % suffix)</Label>
        <PercentageInput
          value={percentageValue}
          onChange={setPercentageValue}
        />
      </div>
      <div className="space-y-2">
        <Label>Decimal (fixed fraction digits)</Label>
        <DecimalInput
          value={decimalValue}
          onChange={setDecimalValue}
          fractionDigits={3}
        />
      </div>
    </div>
  );
}

function PrefixSuffixDemo() {
  return (
    <div className="max-w-sm space-y-4">
      <div className="space-y-2">
        <Label>Currency Input</Label>
        <Input
          prefix={<IconCurrencyDollar className="h-4 w-4" aria-hidden="true" />}
          placeholder="0.00"
        />
      </div>
      <div className="space-y-2">
        <Label>Percentage Input</Label>
        <Input
          suffix={<IconPercentage className="h-4 w-4" aria-hidden="true" />}
          placeholder="0"
        />
      </div>
      <div className="space-y-2">
        <Label>Email Input</Label>
        <Input
          prefix={<IconAt className="h-4 w-4" aria-hidden="true" />}
          type="email"
          placeholder="username"
          suffix="@example.com"
        />
      </div>
      <div className="space-y-2">
        <Label>Search Input</Label>
        <Input
          prefix={<IconSearch className="h-4 w-4" aria-hidden="true" />}
          placeholder="Search..."
        />
      </div>
      <div className="space-y-2">
        <Label>Phone Number</Label>
        <Input prefix="+1" type="tel" placeholder="(555) 000-0000" />
      </div>
      <div className="space-y-2">
        <Label>Price Range</Label>
        <div className="flex items-center gap-2">
          <Input prefix="$" placeholder="Min" />
          <span className="text-muted-foreground">to</span>
          <Input prefix="$" placeholder="Max" />
        </div>
      </div>
    </div>
  );
}

function CompositesDemo() {
  const [isLoading, setIsLoading] = useState(false);

  return (
    <div className="max-w-sm space-y-6">
      <CompositeLabelInputs />

      <CompositeActionInputs />

      <div className="space-y-2">
        <Label>Loading State</Label>
        <InputWithSpinner placeholder="Searching..." isLoading={isLoading} />
        <button
          type="button"
          onClick={() => setIsLoading(!isLoading)}
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          Toggle loading
        </button>
      </div>

      <SimpleTooltip content="This field is required and must be unique">
        <Input placeholder="Hover for help" />
      </SimpleTooltip>
      <SimpleTooltip content="Keep this secret! Never share your API key publicly.">
        <Input placeholder="API Key" type="password" />
      </SimpleTooltip>

      <div className="space-y-2">
        <Label>Country Code</Label>
        <div className="flex">
          <KiraSelect
            options={[
              { value: "+1", label: "+1" },
              { value: "+44", label: "+44" },
              { value: "+33", label: "+33" },
              { value: "+49", label: "+49" },
              { value: "+81", label: "+81" },
            ]}
            defaultValue="+1"
            variant="ghost"
            className="w-28 shrink-0 rounded-l-lg rounded-r-none border-r-0 border-input hover:bg-muted/50 dark:bg-input/30 dark:hover:bg-input/50"
            aria-label="Country code"
            onChange={(value) => console.log("Selected:", value)}
          />
          <Input placeholder="Phone number" className="flex-1 rounded-l-none" />
        </div>
      </div>
      <div className="space-y-2">
        <Label>Domain</Label>
        <div className="flex">
          <Input placeholder="Username" className="flex-1 rounded-r-none" />
          <KiraSelect
            options={[
              { value: "gmail.com", label: "@gmail.com" },
              { value: "yahoo.com", label: "@yahoo.com" },
              { value: "outlook.com", label: "@outlook.com" },
            ]}
            defaultValue="gmail.com"
            variant="ghost"
            className="w-40 shrink-0 rounded-l-none rounded-r-lg border-l-0 border-input hover:bg-muted/50 dark:bg-input/30 dark:hover:bg-input/50"
            aria-label="Email domain"
            onChange={(value) => console.log("Selected:", value)}
          />
        </div>
      </div>

      <CompositeRangeInputs />
    </div>
  );
}

function SearchActionsDemo() {
  const [searchValue, setSearchValue] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [clearableValue, setClearableValue] = useState("Type to clear me");

  return (
    <div className="max-w-sm space-y-6">
      <div className="space-y-2">
        <Label>Debounced Search</Label>
        <SearchInput
          value={searchValue}
          onChange={setSearchValue}
          onSearch={(v) => {
            setIsSearching(true);
            console.log("Searching:", v);
            setTimeout(() => setIsSearching(false), 1000);
          }}
          isLoading={isSearching}
          debounceMs={500}
        />
        <p className="text-xs text-muted-foreground">
          Current value: "{searchValue}"
        </p>
      </div>
      <div className="space-y-2">
        <Label>Size Variants</Label>
        <SearchInput size="xs" placeholder="Extra small search..." />
        <SearchInput size="sm" placeholder="Small search..." />
        <SearchInput placeholder="Default search..." />
        <SearchInput size="lg" placeholder="Large search..." />
        <SearchInput size="xl" placeholder="Extra large search..." />
      </div>

      <div className="space-y-2">
        <Label>Clearable (Controlled)</Label>
        <Input
          value={clearableValue}
          onChange={(e) => setClearableValue(e.target.value)}
          onClear={() => setClearableValue("")}
          showClear
          placeholder="Type something..."
        />
      </div>
      <div className="space-y-2">
        <Label>Clearable (Uncontrolled)</Label>
        <Input showClear placeholder="Type something..." />
      </div>

      <div className="space-y-2">
        <Label>Shareable Link</Label>
        <Input
          value="https://example.com/share/abc123"
          onCopySuccess={() => console.log("Copied!")}
          showCopy
          readOnly
        />
      </div>
      <div className="space-y-2">
        <Label>API Key</Label>
        <Input value="sk-12345abcdef67890" size="sm" showCopy readOnly />
      </div>
      <div className="space-y-2">
        <Label>Invite Code</Label>
        <Input value="WELCOME-2024" size="lg" showCopy readOnly />
      </div>
    </div>
  );
}

function OTPDemo() {
  const [otpValue, setOtpValue] = useState("");
  const [otpComplete, setOtpComplete] = useState(false);

  return (
    <div className="space-y-6">
      <OTPValueSection
        otpValue={otpValue}
        setOtpValue={setOtpValue}
        setOtpComplete={setOtpComplete}
        otpComplete={otpComplete}
      />

      <div className="space-y-3">
        <Label>Size Variants</Label>
        <div className="space-y-3">
          <div className="space-y-1">
            <span className="text-xs text-muted-foreground">Small</span>
            <OTPInput length={4} size="sm" />
          </div>
          <div className="space-y-1">
            <span className="text-xs text-muted-foreground">Default</span>
            <OTPInput length={4} />
          </div>
          <div className="space-y-1">
            <span className="text-xs text-muted-foreground">Large</span>
            <OTPInput length={4} size="lg" />
          </div>
        </div>
      </div>

      <div className="space-y-3">
        <Label>Style Variants</Label>
        <div className="space-y-3">
          <div className="space-y-1">
            <span className="text-xs text-muted-foreground">Default</span>
            <OTPInput length={4} variant="default" />
          </div>
          <div className="space-y-1">
            <span className="text-xs text-muted-foreground">Outline</span>
            <OTPInput length={4} variant="outline" />
          </div>
          <div className="space-y-1">
            <span className="text-xs text-muted-foreground">Filled</span>
            <OTPInput length={4} variant="filled" />
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <Label>With Separator (Phone Format)</Label>
        <OTPInput length={6} separatorAfter={2} gap="lg" />
        <p className="text-xs text-muted-foreground">
          Separator appears after the 3rd digit
        </p>
      </div>

      <div className="space-y-2">
        <Label>Alphanumeric Code</Label>
        <OTPInput length={6} type="alphanumeric" placeholder="—" />
        <p className="text-xs text-muted-foreground">
          Accepts both letters and numbers (auto-uppercased)
        </p>
      </div>

      <div className="space-y-2">
        <Label>PIN Input (Masked)</Label>
        <OTPInput length={4} mask type="numeric" />
        <p className="text-xs text-muted-foreground">
          Values are hidden like a password
        </p>
      </div>

      <div className="space-y-2">
        <Label>Invalid State</Label>
        <OTPInput length={6} invalid />
        <p className="text-xs text-destructive">Invalid verification code</p>
      </div>

      <div className="space-y-2">
        <Label>Disabled</Label>
        <OTPInput length={6} disabled />
      </div>
    </div>
  );
}

function RatingDemo() {
  const [ratingValue, setRatingValue] = useState(3.5);
  const [feedbackRating, setFeedbackRating] = useState(0);

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Label>Interactive Rating</Label>
        <Rating
          value={ratingValue}
          onChange={setRatingValue}
          allowHalf
          showValue
        />
        <p className="text-xs text-muted-foreground">
          Click or use arrow keys to rate. Supports half-stars.
        </p>
      </div>

      <RatingControlsSection />

      <RatingControlsSection2 />

      <RatingControlsSection3 />

      <div className="space-y-2">
        <Label>Half Star Support</Label>
        <div className="flex flex-wrap gap-4">
          <Rating value={2.5} allowHalf readOnly showValue />
          <Rating value={3.5} allowHalf readOnly showValue />
          <Rating value={4.5} allowHalf readOnly showValue />
        </div>
      </div>

      <div className="space-y-3">
        <Label>Custom Max Values</Label>
        <div className="space-y-2">
          <div className="flex items-center gap-4">
            <span className="text-xs text-muted-foreground w-20">3 stars</span>
            <Rating defaultValue={2} max={3} />
          </div>
          <div className="flex items-center gap-4">
            <span className="text-xs text-muted-foreground w-20">5 stars</span>
            <Rating defaultValue={3} max={5} />
          </div>
          <div className="flex items-center gap-4">
            <span className="text-xs text-muted-foreground w-20">10 stars</span>
            <Rating defaultValue={7} max={10} size="sm" />
          </div>
        </div>
      </div>

      <div className="space-y-3">
        <Label>Rating Display (Read-only)</Label>
        <div className="space-y-2">
          <RatingDisplay value={4.7} reviewCount={1234} />
          <RatingDisplay value={3.2} reviewCount={89} color="orange" />
          <RatingDisplay value={5.0} reviewCount={42} color="pink" />
        </div>
        <p className="text-xs text-muted-foreground">
          Use RatingDisplay for showing ratings with review counts
        </p>
      </div>

      <RatingControlsSection4
        feedbackRating={feedbackRating}
        setFeedbackRating={setFeedbackRating}
      />

      <div className="space-y-2">
        <Label>Disabled</Label>
        <Rating defaultValue={3} disabled />
      </div>
    </div>
  );
}

function PasswordDemo() {
  const [pwd, setPwd] = useState("");

  return (
    <div className="max-w-sm space-y-6">
      <div className="space-y-2">
        <Label>Password (with visibility toggle)</Label>
        <PasswordInput placeholder="Enter password" />
      </div>
      <div className="space-y-2">
        <Label>With strength meter</Label>
        <PasswordInput
          value={pwd}
          onChange={(e) => setPwd(e.target.value)}
          showStrength
          placeholder="Try mixing cases, numbers & symbols"
        />
      </div>
      <div className="space-y-2">
        <Label>
          Sign-up (autoComplete=&quot;new-password&quot;, the default)
        </Label>
        <PasswordInput placeholder="Create a password" />
      </div>
      <div className="space-y-2">
        <Label>Sign-in (autoComplete=&quot;current-password&quot;)</Label>
        <PasswordInput
          autoComplete="current-password"
          placeholder="Your password"
        />
      </div>
    </div>
  );
}

const passwordCode = `import { PasswordInput } from "@/components/ui/input"

// Masked by default, with an accessible show/hide toggle.
<PasswordInput placeholder="Enter password" />

// Live strength meter + requirement checklist.
<PasswordInput
  value={pwd}
  onChange={(e) => setPwd(e.target.value)}
  showStrength
/>

// Sign-up form (default autocomplete) vs. sign-in form.
<PasswordInput autoComplete="new-password" />
<PasswordInput autoComplete="current-password" />`;

function CounterDemo() {
  const [handle, setHandle] = useState("");

  return (
    <div className="max-w-sm space-y-6">
      <div className="space-y-2">
        <Label>Username (max 20)</Label>
        <Input
          value={handle}
          onChange={(e) => setHandle(e.target.value)}
          maxLength={20}
          showCount
          placeholder="username"
        />
      </div>
    </div>
  );
}

const counterCode = `import { Input } from "@/components/ui/input"

// Live character counter (needs a controlled value + maxLength).
<Input value={handle} onChange={...} maxLength={20} showCount />`;

function StressDemo() {
  const [zero, setZero] = useState(0);
  const [zeroText, setZeroText] = useState("");
  const [emptyTags, setEmptyTags] = useState<string[]>([]);

  return (
    <div className="max-w-xs space-y-5">
      <div className="space-y-2">
        <Label>Controlled numeric zero (0 must count as a value)</Label>
        <NumericInput
          value={zero}
          onValueChange={(v) => setZero(v ?? 0)}
          min={0}
          max={10}
        />
        <output className="block text-xs text-muted-foreground">
          Value: {zero}
        </output>
        <Input
          value={zeroText}
          onChange={(e) => setZeroText(e.target.value)}
          showClear
          showCount
          maxLength={10}
          placeholder="Type up to 10 chars — counter warns at 9"
        />
      </div>
      <div className="space-y-2">
        <Label className="wrap-break-word">
          Organization-wide-deployment-environment-identifier-and-audit-key
        </Label>
        <Input placeholder="An extremely long placeholder string that should not break the layout of the input or overflow its container in any direction" />
      </div>
      <div className="space-y-2">
        <Label>Very long value</Label>
        <Input defaultValue="A very long controlled value that overflows a narrow input container and must scroll rather than break the layout" />
      </div>
      <div className="space-y-2">
        <Label>Empty tag collection</Label>
        <TagInput
          value={emptyTags}
          onChange={setEmptyTags}
          placeholder="No tags yet…"
        />
      </div>
      <div className="space-y-2">
        <Label>Disabled controls</Label>
        <Input defaultValue="Locked value" disabled />
        <PasswordInput defaultValue="secret-value" disabled />
      </div>
      <div className="space-y-2">
        <Label>RTL</Label>
        <Input
          dir="rtl"
          prefix={<IconAt className="size-4" aria-hidden="true" />}
          placeholder="البريد الإلكتروني"
          defaultValue="مايكل جاكسون"
        />
      </div>
      <StressAddonCases />
    </div>
  );
}

function StressAddonCases() {
  const [query, setQuery] = useState(
    "quarterly-audit-report-2026-final-signed-copy",
  );

  const [token, setToken] = useState(
    "kira_live_9f82a4c71d3e6b05f12a8e9c441b7d20",
  );

  return (
    <>
      <div className="space-y-2">
        <Label>Password with prefix &amp; long value</Label>
        <PasswordInput
          prefix={<IconLock className="size-4" aria-hidden="true" />}
          defaultValue="correct-horse-battery-staple-2026-extra-long!"
        />
      </div>
      <div className="space-y-2">
        <Label>Search loading + clear with long query</Label>
        <SearchInput value={query} onChange={setQuery} isLoading showClear />
      </div>
      <div className="space-y-2">
        <Label>Clear + copy with long value</Label>
        <Input
          value={token}
          onChange={(e) => setToken(e.target.value)}
          onClear={() => setToken("")}
          showClear
          showCopy
        />
      </div>
      <div className="space-y-2">
        <Label>Text prefix &amp; suffix with long value</Label>
        <Input
          prefix="https://"
          suffix=".kira.dev"
          defaultValue="enterprise-design-system-workspace"
        />
      </div>
    </>
  );
}

const stressCode = `import { useState } from "react"
import { Input, NumericInput, PasswordInput, SearchInput, TagInput } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { IconAt, IconLock } from "@tabler/icons-react"

// Long values, addons, loading+clear, clear+copy, disabled states, and RTL in max-w-xs
export function StressDemo() {
  const [zero, setZero] = useState(0)
  const [text, setText] = useState("")
  const [query, setQuery] = useState("quarterly-audit-report-2026-final-signed-copy")
  const [token, setToken] = useState("kira_live_9f82a4c71d3e6b05f12a8e9c441b7d20")
  const [tags, setTags] = useState<string[]>([])

  return (
    <div className="max-w-xs space-y-5">
      <NumericInput value={zero} onValueChange={(v) => setZero(v ?? 0)} min={0} max={10} />
      <Input value={text} onChange={(e) => setText(e.target.value)} showClear showCount maxLength={10} />
      <Input placeholder="An extremely long placeholder string that truncates cleanly" />
      <Input defaultValue="A very long value that scrolls inside a narrow input" />
      <TagInput value={tags} onChange={setTags} placeholder="No tags yet…" />
      <Input defaultValue="Locked value" disabled />
      <PasswordInput defaultValue="secret-value" disabled />
      <Input dir="rtl" prefix={<IconAt className="size-4" aria-hidden="true" />} placeholder="البريد الإلكتروني" defaultValue="مايكل جاكسون" />
      <PasswordInput prefix={<IconLock className="size-4" aria-hidden="true" />} defaultValue="correct-horse-battery-staple-2026-extra-long!" />
      <SearchInput value={query} onChange={setQuery} isLoading showClear />
      <Input value={token} onChange={(e) => setToken(e.target.value)} onClear={() => setToken("")} showClear showCopy />
      <Input prefix="https://" suffix=".kira.dev" defaultValue="enterprise-design-system-workspace" />
    </div>
  )
}`;

function TagsDemo() {
  const [tags, setTags] = useState<string[]>(["design", "react"]);

  return (
    <div className="max-w-sm space-y-6">
      <div className="space-y-2">
        <Label>Tags (Enter or comma to add, Backspace to remove)</Label>
        <TagInput value={tags} onChange={setTags} maxTags={6} />
        <p className="text-xs text-muted-foreground">
          {tags.length}/6 tags — {tags.join(", ") || "none yet"}
        </p>
      </div>
      <div className="space-y-2">
        <Label>Uncontrolled</Label>
        <TagInput defaultValue={["one"]} placeholder="Add a tag…" />
      </div>
    </div>
  );
}

const tagsCode = `import { TagInput } from "@/components/ui/input"

<TagInput value={tags} onChange={setTags} maxTags={6} />

// Uncontrolled
<TagInput defaultValue={["one"]} placeholder="Add a tag…" />`;

function FileInputDemo() {
  const [selectedNames, setSelectedNames] = useState<string[]>([]);
  const [submittedNames, setSubmittedNames] = useState<string[]>([]);

  const handleFiles = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.currentTarget.files;

    if (!files) return;

    setSelectedNames(
      Array.from(files).map(
        (file) => `${file.name} (${(file.size / 1024).toFixed(1)} KB)`,
      ),
    );
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    // Real FileList entries land in FormData; the staging input is read here.
    const names = Array.from(
      new FormData(event.currentTarget).getAll("attachments"),
    )
      .filter((entry): entry is File => entry instanceof File)
      .map((file) => file.name);

    setSubmittedNames(names);
  };

  return (
    <div className="space-y-6">
      <FileInputFormDataFormGetAllQuotAttachmentsSection
        handleSubmit={handleSubmit}
        handleFiles={handleFiles}
        selectedNames={selectedNames}
        setSelectedNames={setSelectedNames}
        setSubmittedNames={setSubmittedNames}
        submittedNames={submittedNames}
      />

      <FileInputDesktopBrowsersIgnoreSection />

      <p className="max-w-md text-xs text-muted-foreground">
        <code>&lt;Input type=&quot;file&quot; /&gt;</code> is the compact native
        file selector. For validation, drag-and-drop, paste, previews, and
        upload transport use the separate <code>FileUpload</code> component —
        the two modules stay independent.
      </p>
    </div>
  );
}

const fileInputCode = `import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useState } from "react"

export function FileInputDemo() {
  const [selectedNames, setSelectedNames] = useState<string[]>([])

  const handleFiles = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.currentTarget.files
    if (!files) return
    setSelectedNames(
      Array.from(files).map((file) => \`\${file.name} (\${(file.size / 1024).toFixed(1)} KB)\`),
    )
  }

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    // Real File entries land in FormData under the input's name.
    const names = Array.from(
      new FormData(event.currentTarget).getAll("attachments"),
    ).filter((entry): entry is File => entry instanceof File)
      .map((file) => file.name)
    console.log(names)
  }

  return (
    <form onSubmit={handleSubmit}>
      <Label htmlFor="attachments">Attachments</Label>
      <Input
        id="attachments"
        type="file"
        name="attachments"
        accept=".pdf,image/*"
        multiple
        onChange={handleFiles}
      />
      <button type="submit">Submit FormData</button>
      <button type="reset">Reset</button>
    </form>
  )
}`;

export default function InputPage() {
  return (
    <ComponentPage>
      <PageHeader
        title="Input"
        version="v3.0.3"
        description="A comprehensive collection of input components for forms and data entry. Includes basic inputs, numeric inputs, formatted inputs, OTP, ratings, password fields, tag inputs, and composable patterns."
      />

      <FeatureGrid
        features={inputPageFeatures}
        description="Accessible form controls and composable input patterns built on Base UI primitives."
      />

      <DemoTabs tabs={inputPageDemoTabs} defaultValue="basic" />

      <KeyboardShortcuts
        shortcuts={inputPageShortcuts}
        description="Keyboard navigation and editing bindings across Input, NumericInput, OTPInput, Rating, and TagInput."
      />

      <UsageBlock
        code={usageCode}
        title="Usage"
        description="Basic implementation examples for common input patterns."
        notes={inputPageUsageNotes}
      />

      <APIReference
        sections={inputPageAPISections}
        description="Props, types, and defaults for every exported Input component."
      />

      <Changelog
        entries={inputPageChangelogEntries}
        title="Changelog"
        description="Version history for Input."
      />
    </ComponentPage>
  );
}

// Static demo metadata stays co-located at the bottom, typed via satisfies.
const inputPageFeatures = [
  {
    title: "Accessible",
    description:
      "WAI-ARIA compliant with proper labels, keyboard navigation, and screen reader support across all input types.",
  },
  {
    title: "Customizable",
    description:
      "Size variants, prefix/suffix support, formatted inputs, and composable patterns for any use case.",
  },
  {
    title: "Composable",
    description:
      "Mix and match with labels, buttons, spinners, tooltips, dropdowns, and clusters for complex form layouts.",
  },
] satisfies ReactComponentProps<typeof FeatureGrid>["features"];

const inputPageDemoTabs = [
  {
    value: "basic",
    label: "Basic",
    group: "Core",
    demo: (
      <DemoWrapper
        title="Basic Input & Size Variants"
        description="The foundational input component with multiple size variants. Supports all native HTML input types including text, email, password, and number."
        code={basicCode}
      >
        <BasicDemo />
      </DemoWrapper>
    ),
  },
  {
    value: "file",
    label: "File",
    group: "Core",
    demo: (
      <DemoWrapper
        title="Native File Input"
        description="The compact native file selector: pick files, read the FileList, and submit real File entries through FormData. For validation, drag-and-drop, paste, previews, and upload transport see the separate FileUpload component."
        code={fileInputCode}
      >
        <FileInputDemo />
      </DemoWrapper>
    ),
  },
  {
    value: "prefix-suffix",
    label: "Prefix/Suffix",
    group: "Core",
    demo: (
      <DemoWrapper
        title="Prefix & Suffix"
        description="Inputs with decorative or informational elements at the start or end. Supports both icons and text as prefix/suffix."
        code={prefixSuffixCode}
      >
        <PrefixSuffixDemo />
      </DemoWrapper>
    ),
  },
  {
    value: "composites",
    label: "Composites",
    group: "Core",
    demo: (
      <DemoWrapper
        title="Input Composites"
        description="Pre-built composite components combining inputs with labels, buttons, spinners, tooltips, dropdowns, and clusters."
        code={compositesCode}
      >
        <CompositesDemo />
      </DemoWrapper>
    ),
  },
  {
    value: "search-actions",
    label: "Search & Actions",
    group: "Core",
    demo: (
      <DemoWrapper
        title="Search & Action Inputs"
        description="Debounced search input with loading state, clearable inputs, and copy-to-clipboard functionality."
        code={searchActionsCode}
      >
        <SearchActionsDemo />
      </DemoWrapper>
    ),
  },
  {
    value: "numeric",
    label: "Numeric",
    group: "Specialized",
    demo: (
      <DemoWrapper
        title="Numeric Input"
        description="Specialized input for numeric values with optional increment/decrement buttons. Supports min/max constraints and custom step values."
        code={numericCode}
      >
        <NumericDemo />
      </DemoWrapper>
    ),
  },
  {
    value: "formatted",
    label: "Formatted",
    group: "Specialized",
    demo: (
      <DemoWrapper
        title="Formatted Inputs"
        description="Smart inputs that automatically format values as you type. Includes currency, percentage, and decimal inputs with locale-aware formatting."
        code={formattedCode}
      >
        <FormattedDemo />
      </DemoWrapper>
    ),
  },
  {
    value: "otp",
    label: "OTP",
    group: "Specialized",
    demo: (
      <DemoWrapper
        title="OTP Input"
        description="One-time password input with separated digit boxes. Supports auto-focus advancement, paste handling, keyboard navigation, and numeric/alphanumeric modes."
        code={otpCode}
      >
        <OTPDemo />
      </DemoWrapper>
    ),
  },
  {
    value: "rating",
    label: "Rating",
    group: "Specialized",
    demo: (
      <DemoWrapper
        title="Rating"
        description="Star rating component with hover preview, half-star support, keyboard navigation, and customizable icons/colors."
        code={ratingCode}
      >
        <RatingDemo />
      </DemoWrapper>
    ),
  },
  {
    value: "password",
    label: "Password",
    group: "Specialized",
    demo: (
      <DemoWrapper
        title="Password Input"
        description="Masked by default with an accessible show/hide toggle, plus an optional live strength meter and requirement checklist. Lets you drop the 'confirm password' field."
        code={passwordCode}
      >
        <PasswordDemo />
      </DemoWrapper>
    ),
  },
  {
    value: "counter",
    label: "Counter",
    group: "Specialized",
    demo: (
      <DemoWrapper
        title="Character Counter"
        description="A live n/max counter that announces politely and warns when the limit is reached. Works on Input and Textarea."
        code={counterCode}
      >
        <CounterDemo />
      </DemoWrapper>
    ),
  },
  {
    value: "tags",
    label: "Tags",
    group: "Specialized",
    demo: (
      <DemoWrapper
        title="Tag Input"
        description="Type and press Enter or comma to add a tag; Backspace removes the last. Supports controlled and uncontrolled use, dedupe, and a max count."
        code={tagsCode}
      >
        <TagsDemo />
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
        description="Long labels, placeholders, and values, controlled zero, empty tags, disabled controls, and RTL text inside a max-w-xs column."
        code={stressCode}
      >
        <StressDemo />
      </DemoWrapper>
    ),
  },
] satisfies ReactComponentProps<typeof DemoTabs>["tabs"];

const inputPageShortcuts = [
  { keys: "Tab", description: "Move focus to next input." },
  { keys: "Shift + Tab", description: "Move focus to previous input." },
  {
    keys: "Enter",
    description: "Submit form, trigger search, or commit a tag.",
  },
  { keys: "Escape", description: "Clear SearchInput or close dropdown." },
  {
    keys: "Arrow Left / Right",
    description: "Navigate OTP digits, TagInput chips, or adjust Rating.",
  },
  {
    keys: "Backspace",
    description: "Delete and move to previous OTP digit or remove last tag.",
  },
  {
    keys: "Arrow Up / Down",
    description:
      "Increment/decrement NumericInput (hold Alt for smallStep, Shift for largeStep).",
  },
] satisfies ReactComponentProps<typeof KeyboardShortcuts>["shortcuts"];

const inputPageUsageNotes = [
  {
    label: "Shared height ladder",
    body: "Input, NumericInput, SearchInput, TagInput, and all composites share the xs through xl (h-7 to h-11) ladder so controls align cleanly with Button and Select.",
  },
  {
    label: "Base UI primitives",
    body: "NumericInput and TagInput use Base UI NumberField and Combobox. Import OTPInput and Rating from their own modules.",
  },
  {
    label: "Native file inputs",
    body: 'Use <Input type="file" /> for compact native file picking. For drag-and-drop, previews, and validation, use the separate FileUpload component.',
  },
] satisfies ReactComponentProps<typeof UsageBlock>["notes"];

const inputPageAPISections = [
  {
    title: "Input",
    props: [
      {
        prop: "size",
        type: '"xs" | "sm" | "default" | "lg" | "xl"',
        default: '"default"',
        description: "Size variant of the input.",
      },
      {
        prop: "prefix",
        type: "ReactNode",
        default: "-",
        description: "Element displayed before the input.",
      },
      {
        prop: "suffix",
        type: "ReactNode",
        default: "-",
        description: "Element displayed after the input.",
      },
      {
        prop: "showClear",
        type: "boolean",
        default: "false",
        description: "Show clear button when input has value.",
      },
      {
        prop: "onClear",
        type: "() => void",
        default: "-",
        description: "Callback when clear button is clicked.",
      },
      {
        prop: "showCopy",
        type: "boolean",
        default: "false",
        description: "Show copy-to-clipboard button.",
      },
      {
        prop: "onCopySuccess / onCopyError",
        type: "(() => void) / ((error: Error) => void)",
        default: "-",
        description: "Callbacks when clipboard copy succeeds or fails.",
      },
      {
        prop: "showCount",
        type: "boolean",
        default: "false",
        description:
          "Show a live character counter below the input (requires a controlled value).",
      },
    ],
  },
  {
    title: "CharacterCounter",
    props: [
      {
        prop: "currentLength",
        type: "number",
        default: "-",
        description: "Current character count to display.",
      },
      {
        prop: "maxLength",
        type: "number",
        default: "-",
        description:
          "Optional maximum length; warns at 90% and switches to destructive at the limit.",
      },
      {
        prop: "className",
        type: "string",
        default: "-",
        description: "Additional CSS classes.",
      },
    ],
  },
  {
    title: "NumericInput",
    props: [
      {
        prop: "value",
        type: "number | null",
        default: "-",
        description: "Current numeric value; null renders an empty field.",
      },
      {
        prop: "onValueChange",
        type: "(value: number | null) => void",
        default: "-",
        description: "Callback when value changes; null when cleared.",
      },
      {
        prop: "min / max",
        type: "number",
        default: "-",
        description: "Minimum and maximum allowed values.",
      },
      {
        prop: "step",
        type: 'number | "any"',
        default: "1",
        description: "Step for buttons and arrow keys.",
      },
      {
        prop: "smallStep / largeStep",
        type: "number",
        default: "0.1 / 10",
        description: "Step while Alt (smallStep) or Shift (largeStep) is held.",
      },
      {
        prop: "allowOutOfRange",
        type: "boolean",
        default: "false",
        description:
          "Allow typed values outside min/max; steppers still clamp.",
      },
      {
        prop: "scrub",
        type: "boolean",
        default: "false",
        description: "Drag the input text horizontally to scrub the value.",
      },
      {
        prop: "showButtons",
        type: "boolean",
        default: "true",
        description: "Show increment/decrement buttons.",
      },
      {
        prop: "size",
        type: '"xs" | "sm" | "default" | "lg" | "xl"',
        default: '"default"',
        description: "Control and stepper height variant.",
      },
    ],
  },
  {
    title: "InputWithSpinner",
    props: [
      {
        prop: "isLoading",
        type: "boolean",
        default: "false",
        description: "Show an inline loading spinner in the suffix area.",
      },
      {
        prop: "size",
        type: '"xs" | "sm" | "default" | "lg" | "xl"',
        default: '"default"',
        description: "Input size variant.",
      },
    ],
  },
  {
    title: "PasswordInput",
    props: [
      {
        prop: "showStrength",
        type: "boolean",
        default: "false",
        description:
          "Show a live strength meter and requirement checklist below the field.",
      },
      {
        prop: "autoComplete",
        type: "string",
        default: '"new-password"',
        description:
          'HTML autocomplete hint; pass "current-password" on login forms.',
      },
      {
        prop: "size",
        type: '"xs" | "sm" | "default" | "lg" | "xl"',
        default: '"default"',
        description: "Input size variant.",
      },
    ],
  },
  {
    title: "TagInput",
    props: [
      {
        prop: "value / defaultValue",
        type: "string[]",
        default: "[]",
        description: "Controlled or initial array of tag strings.",
      },
      {
        prop: "onChange",
        type: "(tags: string[]) => void",
        default: "-",
        description: "Callback when tags are added or removed.",
      },
      {
        prop: "separators",
        type: "string[]",
        default: '["Enter", ","]',
        description: "Keys that commit the current draft as a tag.",
      },
      {
        prop: "maxTags",
        type: "number",
        default: "-",
        description: "Maximum number of tags allowed.",
      },
      {
        prop: "allowDuplicates",
        type: "boolean",
        default: "false",
        description: "Allow duplicate tag values.",
      },
      {
        prop: "size",
        type: '"xs" | "sm" | "default" | "lg" | "xl"',
        default: '"default"',
        description: "Minimum container height variant.",
      },
    ],
  },
  {
    title: "OTPInput",
    props: [
      {
        prop: "length",
        type: "4 | 5 | 6 | 7 | 8",
        default: "6",
        description: "Number of OTP digits (4-8).",
      },
      {
        prop: "value",
        type: "string",
        default: '""',
        description: "Current OTP value.",
      },
      {
        prop: "onChange",
        type: "(value: string) => void",
        default: "-",
        description: "Callback when OTP value changes.",
      },
      {
        prop: "onComplete",
        type: "(code: string) => void",
        default: "-",
        description: "Callback when all digits are entered.",
      },
      {
        prop: "type",
        type: '"numeric" | "alphanumeric" | "alpha"',
        default: '"numeric"',
        description:
          'Allowed input type (maps to Base UI validationType; "alphabetic" renamed to "alpha").',
      },
      {
        prop: "autoSubmit",
        type: "boolean",
        default: "false",
        description: "Submit the owning form when the OTP completes.",
      },
      {
        prop: "mask",
        type: "boolean",
        default: "false",
        description: "Hide entered values like a password.",
      },
      {
        prop: "size",
        type: '"sm" | "default" | "lg"',
        default: '"default"',
        description: "Size variant.",
      },
      {
        prop: "variant",
        type: '"default" | "outline" | "filled"',
        default: '"default"',
        description: "Visual style variant.",
      },
      {
        prop: "gap",
        type: '"sm" | "default" | "lg"',
        default: '"default"',
        description: "Spacing between OTP slots.",
      },
      {
        prop: "separatorAfter",
        type: "number",
        default: "-",
        description: "Show separator after this 1-based digit index.",
      },
      {
        prop: "invalid",
        type: "boolean",
        default: "false",
        description: "Show error state styling.",
      },
    ],
  },
  {
    title: "Rating",
    props: [
      {
        prop: "value",
        type: "number",
        default: "-",
        description: "Current controlled rating value.",
      },
      {
        prop: "defaultValue",
        type: "number",
        default: "0",
        description: "Initial value for uncontrolled mode.",
      },
      {
        prop: "onChange",
        type: "(value: number) => void",
        default: "-",
        description: "Callback when rating changes.",
      },
      {
        prop: "max",
        type: "number",
        default: "5",
        description: "Maximum rating value.",
      },
      {
        prop: "allowHalf",
        type: "boolean",
        default: "false",
        description: "Allow half-star ratings.",
      },
      {
        prop: "allowClear",
        type: "boolean",
        default: "true",
        description: "Allow clicking the current value to reset to 0.",
      },
      {
        prop: "size",
        type: '"sm" | "default" | "lg" | "xl"',
        default: '"default"',
        description: "Size of rating icons.",
      },
      {
        prop: "color",
        type: '"yellow" | "orange" | "red" | "pink" | "default"',
        default: '"yellow"',
        description: "Color of filled icons.",
      },
      {
        prop: "filledIcon / emptyIcon / halfIcon",
        type: "ReactNode",
        default: "-",
        description: "Custom icons for filled, empty, and half states.",
      },
      {
        prop: "showValue",
        type: "boolean",
        default: "false",
        description: "Display numeric value next to stars.",
      },
      {
        prop: "readOnly",
        type: "boolean",
        default: "false",
        description: "Disable interaction while keeping visual contrast.",
      },
    ],
  },
  {
    title: "RatingDisplay",
    props: [
      {
        prop: "value",
        type: "number",
        default: "0",
        description: "Rating value to display.",
      },
      {
        prop: "showFraction",
        type: "boolean",
        default: "true",
        description: "Display the formatted decimal rating value.",
      },
      {
        prop: "reviewCount",
        type: "number",
        default: "-",
        description: "Number of reviews to show.",
      },
      {
        prop: "color",
        type: '"yellow" | "orange" | "red" | "pink" | "default"',
        default: '"yellow"',
        description: "Color of the rating stars.",
      },
    ],
  },
  {
    title: "SearchInput",
    props: [
      {
        prop: "value",
        type: "string",
        default: "-",
        description: "Current controlled search value.",
      },
      {
        prop: "onChange",
        type: "(value: string) => void",
        default: "-",
        description: "Callback when input changes.",
      },
      {
        prop: "onSearch",
        type: "(value: string) => void",
        default: "-",
        description: "Callback when search is triggered (debounced).",
      },
      {
        prop: "debounceMs",
        type: "number",
        default: "300",
        description: "Debounce delay in milliseconds.",
      },
      {
        prop: "isLoading",
        type: "boolean",
        default: "false",
        description: "Show loading spinner.",
      },
      {
        prop: "showClear",
        type: "boolean",
        default: "true",
        description: "Show clear button when non-empty.",
      },
      {
        prop: "size",
        type: '"xs" | "sm" | "default" | "lg" | "xl"',
        default: '"default"',
        description: "Size variant.",
      },
    ],
  },
  {
    title: "CurrencyInput / PercentageInput / DecimalInput",
    props: [
      {
        prop: "value",
        type: "number | null",
        default: "-",
        description: "Current numeric value.",
      },
      {
        prop: "onChange",
        type: "(value: number | null) => void",
        default: "-",
        description: "Callback when value changes.",
      },
      {
        prop: "currency",
        type: "string",
        default: '"USD"',
        description: "ISO currency code (CurrencyInput only).",
      },
      {
        prop: "locale",
        type: "string",
        default: "-",
        description: "BCP 47 locale tag for Intl formatting.",
      },
      {
        prop: "fractionDigits",
        type: "number",
        default: "2",
        description: "Number of fractional digits.",
      },
      {
        prop: "useGrouping",
        type: "boolean",
        default: "true",
        description: "Use thousands separators (DecimalInput only).",
      },
      {
        prop: "size",
        type: '"xs" | "sm" | "default" | "lg" | "xl"',
        default: '"default"',
        description: "Input size variant.",
      },
    ],
  },
] satisfies ReactComponentProps<typeof APIReference>["sections"];

// Static demo metadata stays co-located and follows its source constants.
const inputPageChangelogEntries = [
  {
    version: "3.0.3",
    date: "11 December 2026",
    changes: [
      {
        type: "fixed",
        title:
          "Unified NumericInput focus shell, state handling, and keyboard a11y",
        description:
          "Lifted NumericInput's border, rounded corners, and focus/invalid rings onto the outer NumberField.Group shell with tabular-nums and hairline stepper dividers; fixed uncontrolled mode in NumericInput and OTPInput, controlled null resets in Currency/Percentage/Decimal inputs, debounced clear and key composition in SearchInput, uncontrolled strength scoring and aria-describedby merging in PasswordInput, duplicate Backspace commits and readOnly guards in TagInput, default step leakage in Input, and keyboard navigation, roving tabIndex, ARIA radio semantics, RTL half-star selection, and prop leakage in Rating/RatingDisplay.",
      },
    ],
  },
  {
    version: "3.0.2",
    date: "02 December 2026",
    changes: [
      {
        type: "fixed",
        title: "Full-shell theme-aware browser autofill styling",
        description:
          "Neutralized the inner <input> UA autofill box (preserving foreground text/caret contrast, prefers-reduced-motion safety, and forced-colors fallback) and lifted the autofill surface tint onto the entire rounded input-shell (bg-accent/40 light, dark:bg-accent/30 dark) so prefix, text, and suffix share one seamless, theme-harmonious wash.",
      },
    ],
  },
  {
    version: "3.0.1",
    date: "28 November 2026",
    changes: [
      {
        type: "fixed",
        title: "Flex input shell eliminates prefix, suffix, and toggle overlap",
        description:
          "Refactored Input to a flex shell with real 4px-scale gaps (gap-2 on xs/sm/default, gap-3 on lg/xl) and logical ps-*/pe-* padding, removing all hardcoded pl-*/pr-* offset maps. Fixes cramped leading icons, PasswordInput toggle text collision, combined suffix + clear/copy overlaps (such as loading SearchInput), arbitrary-width text addons, and RTL mirroring.",
      },
      {
        type: "fixed",
        title: "Action button accessibility & reduced motion",
        description:
          "Added focus-visible rings and hover surfaces to clear, copy, and password-toggle buttons while preserving 24px WCAG 2.5.8 target sizes, forwarded disabled state and xs icon sizing to PasswordInput's toggle, gated spinner and button transitions on useReducedMotion, and simplified SearchInput and InputWithSpinner to compose directly via Input prefix/suffix.",
      },
      {
        type: "changed",
        title: "Elevated native file input button styling",
        description:
          "Styled <Input type='file' /> with a bordered, high-contrast inset pill for the file-selector button, concentric start padding, a 12px gap before muted status/filename text, hover states, and clean vertical centering across all sizes.",
      },
    ],
  },
  {
    version: "3.0.0",
    date: "26 November 2026",
    changes: [
      {
        type: "breaking",
        title: "Extracted otp-input & rating; removed compound wrappers",
        description:
          "Extracted OTPInput to @/components/ui/otp-input and Rating/RatingDisplay to @/components/ui/rating. Removed InputWithLabel, InputWithButton, InputWithTooltip, InputWithDropdown, InputCluster, and direct toast calls from input.tsx (use Field and InputGroup instead), breaking the input ↔ field circular dependency and reducing transitive registry dependencies from 10 to 1.",
      },
    ],
  },
  {
    version: "2.3.1",
    date: "18 November 2026",
    changes: [
      {
        type: "fixed",
        title: "Prefix/suffix icons get the contract affordance size",
        description:
          "Bare icons passed as prefix/suffix are now sized by the container (size-3 at xs, size-4 above), so they can never overlap the text offsets recomputed in 2.3.0. Explicitly sized icons are untouched.",
      },
    ],
  },
  {
    version: "2.3.0",
    date: "18 November 2026",
    changes: [
      {
        type: "added",
        title: "xl size",
        description:
          "New h-11 (44px) xl size with px-5 and text-base completes the shared control ladder (h-7/8/9/10/11) across Input, SearchInput, NumericInput, TagInput, and the composites.",
      },
      {
        type: "changed",
        title: "Ladder-aligned heights and padding",
        description:
          "xs h-6→h-7, sm h-7→h-8 (0.8rem text→text-xs), default h-8→h-9 with px-4, lg h-9→h-10 with px-5. Inputs now render equal heights beside Buttons and Selects at every size. Prefix/suffix and clear/copy offsets recomputed from container px + affordance width + 4px gap (single action pr-9/10/11/12, double pr-16/17/18/19).",
      },
      {
        type: "changed",
        title: "Composites follow the ladder",
        description:
          "InputWithButton's sizeToButton step-down workaround is gone — the button now takes the input's size directly. InputWithDropdown passes size to its select, NumericInput steppers scale size-7/8/9/10/11 with the ladder, and InputWithSpinner/SearchInput offsets are per-size.",
      },
    ],
  },
  {
    version: "2.2.1",
    date: "06 November 2026",
    changes: [
      {
        type: "added",
        title: "File tab: native file input demo",
        description:
          'Added a File tab demonstrating <Input type="file" /> as the compact native selector: FileList reading, FormData(name).getAll submitting real File entries, accept/multiple/capture hints, and native form reset. The Input module stays independent of FileUpload.',
      },
    ],
  },
  {
    version: "2.2.0",
    date: "17 October 2026",
    changes: [
      {
        type: "breaking",
        title: "NumericInput rebuilt on Base UI NumberField",
        description:
          "onChange → onValueChange (fires with null when cleared). Input props showIncrementButtons/onIncrement/onDecrement removed — use NumericInput. New props: smallStep, largeStep, allowOutOfRange, scrub. Alt/Shift stepping, wheel, clamping, and scrubbing come from the primitive.",
      },
      {
        type: "breaking",
        title: "OTPInput rebuilt on Base UI OTPField",
        description:
          'type "alphabetic" renamed to "alpha" (Base UI validationType). Imperative ref handle (focus/clear/getValue/setValue) removed — control via value/onChange. Gains native SMS autofill (hidden one-time-code input) and form autoSubmit.',
      },
      {
        type: "breaking",
        title: "CurrencyInput / PercentageInput / DecimalInput on NumberField",
        description:
          "Now parse and format via Base UI NumberField Intl formatting; negatives and locale-aware input work. Digit-stripping regex removed.",
      },
      {
        type: "breaking",
        title: "TagInput rebuilt on Base UI Combobox multiple + Chips",
        description:
          "Chips render via Combobox.Chips/Chip/ChipRemove with arrow-key navigation between chips. Public props (value, onChange, separators, maxTags, allowDuplicates) unchanged.",
      },
      {
        type: "breaking",
        title: "InputWithDropdown rebuilt on Select",
        description:
          "The hand-rolled outside-click popover is replaced by the shared Select primitive; dropdown opens with full keyboard support.",
      },
      {
        type: "removed",
        title: "TextareaFixed removed",
        description:
          "Use Textarea from @/components/ui/textarea — it provides the same fixed-rows behavior.",
      },
      {
        type: "added",
        title: "Clear with Undo (KiraInputGroup)",
        description:
          "Set undoDuration (ms) on KiraInputGroup with clearable to show a 'Cleared — Undo' strip for that duration; hovering or focusing the strip pauses the timer.",
      },
      {
        type: "added",
        title: "Counter near-limit warning",
        description:
          "Input showCount and KiraInputGroup counter turn warning-colored at ≥90% of maxLength and destructive at the limit.",
      },
      {
        type: "added",
        title: "Password manager support",
        description:
          'PasswordInput passes autoComplete through, defaulting to "new-password"; use "current-password" on login forms. Paste is never blocked.',
      },
      {
        type: "changed",
        title: "InputWithLabel on Field parts",
        description:
          "Label/description/error markup now comes from the shared Field components with wired aria-describedby.",
      },
    ],
  },
  {
    version: "2.1.0",
    date: "10 July 2026",
    changes: [
      {
        type: "added",
        title: "Password Input & Strength Meter",
        description:
          "Added PasswordInput with a masked-by-default field, an accessible show/hide toggle that doesn't steal focus, and an optional live strength meter with a requirement checklist.",
      },
      {
        type: "added",
        title: "Character Counter",
        description:
          "Input and Textarea gained a showCount prop that renders a live n/max counter (aria-live polite) which warns at the limit.",
      },
      {
        type: "added",
        title: "Tag Input",
        description:
          "Added TagInput for chip-style entry: Enter/comma to add, Backspace to remove, with dedupe, maxTags, and controlled/uncontrolled modes.",
      },
      {
        type: "fixed",
        title: "OTP Shake & Icons",
        description:
          "Replaced the OTP invalid-shake setTimeout chain with a single reduced-motion-safe CSS keyframe, and swapped the hand-drawn clear/copy SVGs for Tabler icons with larger tap targets.",
      },
    ],
  },
] satisfies ReactComponentProps<typeof Changelog>["entries"];

function OTPValueSection({
  otpValue,
  setOtpValue,
  setOtpComplete,
  otpComplete,
}: {
  otpValue: string;
  setOtpValue: React.Dispatch<React.SetStateAction<string>>;
  setOtpComplete: React.Dispatch<React.SetStateAction<boolean>>;
  otpComplete: boolean;
}) {
  return (
    <div className="space-y-2">
      <Label>6-Digit Verification Code</Label>
      <OTPInput
        value={otpValue}
        onChange={setOtpValue}
        onComplete={(code) => {
          setOtpComplete(true);
          console.log("OTP Complete:", code);
        }}
      />
      <div className="flex items-center gap-4">
        <p className="text-xs text-muted-foreground">
          Value: "{otpValue}"{" "}
          {otpComplete && <span className="text-success">Complete</span>}
        </p>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            setOtpValue("");
            setOtpComplete(false);
          }}
        >
          Clear
        </Button>
      </div>
    </div>
  );
}

function RatingControlsSection() {
  return (
    <div className="space-y-3">
      <Label>Size Variants</Label>
      <div className="space-y-2">
        <div className="flex items-center gap-4">
          <span className="text-xs text-muted-foreground w-16">Small</span>
          <Rating defaultValue={4} size="sm" />
        </div>
        <div className="flex items-center gap-4">
          <span className="text-xs text-muted-foreground w-16">Default</span>
          <Rating defaultValue={4} />
        </div>
        <div className="flex items-center gap-4">
          <span className="text-xs text-muted-foreground w-16">Large</span>
          <Rating defaultValue={4} size="lg" />
        </div>
        <div className="flex items-center gap-4">
          <span className="text-xs text-muted-foreground w-16">XL</span>
          <Rating defaultValue={4} size="xl" />
        </div>
      </div>
    </div>
  );
}

function RatingControlsSection2() {
  return (
    <div className="space-y-3">
      <Label>Color Variants</Label>
      <div className="space-y-2">
        <div className="flex items-center gap-4">
          <span className="text-xs text-muted-foreground w-16">Yellow</span>
          <Rating defaultValue={4} color="yellow" />
        </div>
        <div className="flex items-center gap-4">
          <span className="text-xs text-muted-foreground w-16">Orange</span>
          <Rating defaultValue={4} color="orange" />
        </div>
        <div className="flex items-center gap-4">
          <span className="text-xs text-muted-foreground w-16">Red</span>
          <Rating defaultValue={4} color="red" />
        </div>
        <div className="flex items-center gap-4">
          <span className="text-xs text-muted-foreground w-16">Pink</span>
          <Rating defaultValue={4} color="pink" />
        </div>
        <div className="flex items-center gap-4">
          <span className="text-xs text-muted-foreground w-16">Primary</span>
          <Rating defaultValue={4} color="default" />
        </div>
      </div>
    </div>
  );
}

function RatingControlsSection3() {
  return (
    <div className="space-y-3">
      <Label>Custom Icons</Label>
      <div className="space-y-2">
        <div className="flex items-center gap-4">
          <span className="text-xs text-muted-foreground w-20">Hearts</span>
          <Rating
            defaultValue={3}
            color="pink"
            filledIcon={<IconHeartFilled aria-hidden="true" />}
            emptyIcon={<IconHeart aria-hidden="true" />}
          />
        </div>
        <div className="flex items-center gap-4">
          <span className="text-xs text-muted-foreground w-20">Fire</span>
          <Rating
            defaultValue={4}
            color="orange"
            max={3}
            filledIcon={<IconFlame aria-hidden="true" />}
            emptyIcon={<IconFlame className="opacity-30" aria-hidden="true" />}
          />
        </div>
        <div className="flex items-center gap-4">
          <span className="text-xs text-muted-foreground w-20">Mood</span>
          <Rating
            defaultValue={4}
            color="yellow"
            filledIcon={<IconMoodSmile aria-hidden="true" />}
            emptyIcon={
              <IconMoodSmile className="opacity-30" aria-hidden="true" />
            }
          />
        </div>
      </div>
    </div>
  );
}

function RatingControlsSection4({
  feedbackRating,
  setFeedbackRating,
}: {
  feedbackRating: number;
  setFeedbackRating: React.Dispatch<React.SetStateAction<number>>;
}) {
  return (
    <div className="space-y-2 p-4 border rounded-lg bg-muted/30">
      <Label>How was your experience?</Label>
      <Rating value={feedbackRating} onChange={setFeedbackRating} size="lg" />
      <div className="flex items-center gap-2 mt-2">
        {feedbackRating > 0 && (
          <>
            <span className="text-sm">
              {feedbackRating === 1 && "Poor"}
              {feedbackRating === 2 && "Fair"}
              {feedbackRating === 3 && "Good"}
              {feedbackRating === 4 && "Great"}
              {feedbackRating === 5 && "Excellent!"}
            </span>
            <Button
              size="sm"
              onClick={() => {
                alert(`Thank you for your ${feedbackRating}-star rating!`);
                setFeedbackRating(0);
              }}
            >
              Submit
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

function FileInputFormDataFormGetAllQuotAttachmentsSection({
  handleSubmit,
  handleFiles,
  selectedNames,
  setSelectedNames,
  setSubmittedNames,
  submittedNames,
}: {
  handleSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
  handleFiles: (event: React.ChangeEvent<HTMLInputElement>) => void;
  selectedNames: string[];
  setSelectedNames: React.Dispatch<React.SetStateAction<string[]>>;
  setSubmittedNames: React.Dispatch<React.SetStateAction<string[]>>;
  submittedNames: string[];
}) {
  return (
    <form onSubmit={handleSubmit} className="max-w-sm space-y-3">
      <div className="space-y-2">
        <Label htmlFor="file-demo-picker">Attachments</Label>
        <Input
          id="file-demo-picker"
          type="file"
          name="attachments"
          accept=".pdf,image/*"
          multiple
          onChange={handleFiles}
        />
        {selectedNames.length > 0 && (
          <ul className="list-inside list-disc text-xs text-muted-foreground">
            {selectedNames.map((name) => (
              <li key={name}>{name}</li>
            ))}
          </ul>
        )}
      </div>
      <div className="flex gap-2">
        <Button type="submit" variant="outline" size="sm">
          Submit FormData
        </Button>
        <Button
          type="reset"
          variant="ghost"
          size="sm"
          onClick={() => {
            setSelectedNames([]);
            setSubmittedNames([]);
          }}
        >
          Reset
        </Button>
      </div>
      {submittedNames.length > 0 && (
        <p className="text-xs text-muted-foreground">
          FormData(form).getAll(&quot;attachments&quot;):{" "}
          {submittedNames.join(", ")}
        </p>
      )}
    </form>
  );
}

function FileInputDesktopBrowsersIgnoreSection() {
  return (
    <div className="max-w-sm space-y-4">
      <div className="space-y-2">
        <Label htmlFor="file-demo-camera">Camera capture (mobile)</Label>
        <Input
          id="file-demo-camera"
          type="file"
          accept="image/*"
          capture="environment"
        />
        <p className="text-xs text-muted-foreground">
          Desktop browsers ignore <code>capture</code> and open the ordinary
          file picker.
        </p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="file-demo-disabled">Disabled</Label>
        <Input id="file-demo-disabled" type="file" disabled />
      </div>
    </div>
  );
}

function CompositeLabelInputs() {
  return (
    <>
      <Field>
        <FieldLabel>Email Address</FieldLabel>
        <Input placeholder="name@example.com" type="email" />
        <FieldDescription>
          We&apos;ll never share your email with anyone else.
        </FieldDescription>
      </Field>
      <Field>
        <FieldLabel>Password</FieldLabel>
        <Input type="password" placeholder="Enter password" />
        <FieldDescription>Must be at least 8 characters</FieldDescription>
      </Field>
      <Field invalid>
        <FieldLabel>Username</FieldLabel>
        <Input placeholder="username" />
        <FieldError>Username is already taken</FieldError>
      </Field>
    </>
  );
}

function CompositeRangeInputs() {
  return (
    <>
      <div className="space-y-2">
        <Label>Date Range</Label>
        <div className="flex">
          <Input
            type="date"
            placeholder="Start date"
            className="rounded-r-none"
          />
          <Input
            type="date"
            placeholder="End date"
            className="rounded-l-none border-l-0"
          />
        </div>
      </div>
      <div className="space-y-2">
        <Label>Time Range</Label>
        <div className="flex">
          <Input
            type="time"
            placeholder="Start time"
            className="rounded-r-none"
          />
          <Input
            type="time"
            placeholder="End time"
            className="rounded-l-none border-l-0"
          />
        </div>
      </div>
      <div className="space-y-2">
        <Label>Price Range</Label>
        <div className="flex">
          <Input
            prefix="$"
            type="number"
            placeholder="Min"
            className="rounded-r-none"
          />
          <Input
            prefix="$"
            type="number"
            placeholder="Max"
            className="rounded-l-none border-l-0"
          />
        </div>
      </div>
    </>
  );
}

function CompositeActionInputs() {
  return (
    <>
      <div className="space-y-2">
        <Label>Subscribe</Label>
        <InputGroup>
          <InputGroupInput placeholder="Enter your email" />
          <InputGroupAddon align="inline-end">
            <InputGroupButton
              variant="default"
              onClick={() => alert("Subscribed!")}
            >
              <IconSend className="w-4 h-4" aria-hidden="true" />
              Subscribe
            </InputGroupButton>
          </InputGroupAddon>
        </InputGroup>
      </div>
      <div className="space-y-2">
        <Label>Search</Label>
        <InputGroup>
          <InputGroupAddon align="inline-start">
            <InputGroupButton
              variant="outline"
              onClick={() => alert("Searching...")}
            >
              <IconSearch className="w-4 h-4" aria-hidden="true" />
              Search
            </InputGroupButton>
          </InputGroupAddon>
          <InputGroupInput placeholder="Search..." />
        </InputGroup>
      </div>
      <div className="space-y-2">
        <Label>Verify</Label>
        <InputGroup>
          <InputGroupInput placeholder="Enter code" />
          <InputGroupAddon align="inline-end">
            <InputGroupButton
              variant="default"
              onClick={() => alert("Verified!")}
            >
              <IconCheck className="w-4 h-4" aria-hidden="true" />
              Verify
            </InputGroupButton>
          </InputGroupAddon>
        </InputGroup>
      </div>
    </>
  );
}
