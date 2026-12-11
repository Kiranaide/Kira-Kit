import type { ComponentProps as ReactComponentProps } from "react";
import { useState } from "react";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  TableCaption,
  TableFooter,
  KiraTable,
  type KiraTableColumn,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import {
  ComponentPage,
  PageHeader,
  FeatureGrid,
  DemoWrapper,
  DemoTabs,
  UsageBlock,
  APIReference,
  Changelog,
  KeyboardShortcuts,
} from "@/components/docs";

const invoices = [
  {
    invoice: "INV001",
    paymentStatus: "Paid",
    totalAmount: "$250.00",
    paymentMethod: "Credit Card",
  },
  {
    invoice: "INV002",
    paymentStatus: "Pending",
    totalAmount: "$150.00",
    paymentMethod: "PayPal",
  },
  {
    invoice: "INV003",
    paymentStatus: "Unpaid",
    totalAmount: "$350.00",
    paymentMethod: "Bank Transfer",
  },
  {
    invoice: "INV004",
    paymentStatus: "Paid",
    totalAmount: "$450.00",
    paymentMethod: "Credit Card",
  },
  {
    invoice: "INV005",
    paymentStatus: "Paid",
    totalAmount: "$550.00",
    paymentMethod: "PayPal",
  },
];

function BasicDemo() {
  return (
    <div className="rounded-lg border border-border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-24">Invoice</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Method</TableHead>
            <TableHead className="text-right">Amount</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {invoices.map((invoice) => (
            <TableRow key={invoice.invoice}>
              <TableCell className="font-medium">{invoice.invoice}</TableCell>
              <TableCell>{invoice.paymentStatus}</TableCell>
              <TableCell>{invoice.paymentMethod}</TableCell>
              <TableCell className="text-right">
                {invoice.totalAmount}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

const basicCode = `import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table"

<Table>
  <TableHeader>
    <TableRow>
      <TableHead>Invoice</TableHead>
      <TableHead>Status</TableHead>
      <TableHead>Method</TableHead>
      <TableHead className="text-right">Amount</TableHead>
    </TableRow>
  </TableHeader>
  <TableBody>
    <TableRow>
      <TableCell className="font-medium">INV001</TableCell>
      <TableCell>Paid</TableCell>
      <TableCell>Credit Card</TableCell>
      <TableCell className="text-right">$250.00</TableCell>
    </TableRow>
  </TableBody>
</Table>`;

function InvoicePreviewTable({
  caption,
  showFooter = false,
}: {
  caption?: string;
  showFooter?: boolean;
}) {
  return (
    <div className="rounded-lg border border-border">
      <Table>
        {caption ? <TableCaption>{caption}</TableCaption> : null}
        <TableHeader>
          <TableRow>
            <TableHead>Invoice</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Amount</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {invoices.slice(0, 2).map((invoice) => (
            <TableRow key={invoice.invoice}>
              <TableCell className="font-medium">{invoice.invoice}</TableCell>
              <TableCell>{invoice.paymentStatus}</TableCell>
              <TableCell className="text-right">
                {invoice.totalAmount}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
        {showFooter ? (
          <TableFooter>
            <TableRow>
              <TableCell colSpan={2}>Total</TableCell>
              <TableCell className="text-right">$400.00</TableCell>
            </TableRow>
          </TableFooter>
        ) : null}
      </Table>
    </div>
  );
}

function VariantsDemo() {
  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-medium mb-2">Default</p>
        <InvoicePreviewTable />
      </div>

      <div>
        <p className="text-sm font-medium mb-2">With Caption</p>
        <InvoicePreviewTable caption="A list of your recent invoices." />
      </div>

      <div>
        <p className="text-sm font-medium mb-2">With Footer</p>
        <InvoicePreviewTable showFooter />
      </div>
    </div>
  );
}

const variantsCode = `import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  TableCaption,
  TableFooter,
} from "@/components/ui/table"

<Table>
  <TableCaption>A list of your recent invoices.</TableCaption>
  <TableHeader>
    <TableRow>
      <TableHead>Invoice</TableHead>
      <TableHead>Status</TableHead>
      <TableHead className="text-right">Amount</TableHead>
    </TableRow>
  </TableHeader>
  <TableBody>
    <TableRow>
      <TableCell>INV001</TableCell>
      <TableCell>Paid</TableCell>
      <TableCell className="text-right">$250.00</TableCell>
    </TableRow>
  </TableBody>
  <TableFooter>
    <TableRow>
      <TableCell colSpan={2}>Total</TableCell>
      <TableCell className="text-right">$400.00</TableCell>
    </TableRow>
  </TableFooter>
</Table>`;

function StripedDemo() {
  return (
    <div className="rounded-lg border border-border">
      <Table striped>
        <TableHeader>
          <TableRow>
            <TableHead>Invoice</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Method</TableHead>
            <TableHead className="text-right">Amount</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {invoices.map((invoice) => (
            <TableRow key={invoice.invoice}>
              <TableCell className="font-medium">{invoice.invoice}</TableCell>
              <TableCell>{invoice.paymentStatus}</TableCell>
              <TableCell>{invoice.paymentMethod}</TableCell>
              <TableCell className="text-right">
                {invoice.totalAmount}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

const stripedCode = `import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table"

<Table striped>
  <TableHeader>
    <TableRow>
      <TableHead>Invoice</TableHead>
      <TableHead>Status</TableHead>
    </TableRow>
  </TableHeader>
  <TableBody>
    <TableRow>
      <TableCell>INV001</TableCell>
      <TableCell>Paid</TableCell>
    </TableRow>
  </TableBody>
</Table>`;

function HoverDemo() {
  return (
    <div className="rounded-lg border border-border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Invoice</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Method</TableHead>
            <TableHead className="text-right">Amount</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {invoices.map((invoice) => (
            <TableRow key={invoice.invoice} className="hover:bg-muted/50">
              <TableCell className="font-medium">{invoice.invoice}</TableCell>
              <TableCell>{invoice.paymentStatus}</TableCell>
              <TableCell>{invoice.paymentMethod}</TableCell>
              <TableCell className="text-right">
                {invoice.totalAmount}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

const hoverCode = `import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table"

<Table>
  <TableHeader>
    <TableRow>
      <TableHead>Invoice</TableHead>
      <TableHead>Status</TableHead>
    </TableRow>
  </TableHeader>
  <TableBody>
    <TableRow className="hover:bg-muted/50">
      <TableCell>INV001</TableCell>
      <TableCell>Paid</TableCell>
    </TableRow>
  </TableBody>
</Table>`;

function BorderlessDemo() {
  return (
    <div className="rounded-lg border border-border">
      <Table>
        <TableHeader className="border-b-0">
          <TableRow>
            <TableHead className="border-b-0">Invoice</TableHead>
            <TableHead className="border-b-0">Status</TableHead>
            <TableHead className="border-b-0">Method</TableHead>
            <TableHead className="border-b-0 text-right">Amount</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {invoices.map((invoice) => (
            <TableRow
              key={invoice.invoice}
              className="border-b-0 last:border-0"
            >
              <TableCell className="border-b-0 font-medium">
                {invoice.invoice}
              </TableCell>
              <TableCell className="border-b-0">
                {invoice.paymentStatus}
              </TableCell>
              <TableCell className="border-b-0">
                {invoice.paymentMethod}
              </TableCell>
              <TableCell className="border-b-0 text-right">
                {invoice.totalAmount}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

const borderlessCode = `import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table"

<Table>
  <TableHeader className="border-b-0">
    <TableRow>
      <TableHead className="border-b-0">Invoice</TableHead>
      <TableHead className="border-b-0">Status</TableHead>
    </TableRow>
  </TableHeader>
  <TableBody>
    <TableRow className="border-b-0">
      <TableCell className="border-b-0">INV001</TableCell>
      <TableCell className="border-b-0">Paid</TableCell>
    </TableRow>
  </TableBody>
</Table>`;

type Invoice = (typeof invoices)[number];

const kiraColumns: KiraTableColumn<Invoice>[] = [
  { key: "invoice", header: "Invoice", sortable: true, stickyColumn: true },
  { key: "paymentStatus", header: "Status", sortable: true },
  { key: "paymentMethod", header: "Method" },
  { key: "totalAmount", header: "Amount", sortable: true, align: "right" },
];

function KiraTableDemo() {
  const [selected, setSelected] = useState<string[]>([]);

  return (
    <div className="space-y-3">
      <KiraTable
        label="Recent invoices"
        columns={kiraColumns}
        data={invoices}
        getRowId={(row) => row.invoice}
        caption="Sortable, selectable — click a header to sort."
        striped
        selectable
        onSelectionChange={setSelected}
        defaultSort={{ key: "invoice", dir: "asc" }}
      />
      <p className="text-sm text-muted-foreground" aria-live="polite">
        {selected.length} row{selected.length === 1 ? "" : "s"} selected
      </p>
    </div>
  );
}

const kiraCode = `import { KiraTable, type KiraTableColumn } from "@/components/ui/table"

const columns: KiraTableColumn<Invoice>[] = [
  { key: "invoice", header: "Invoice", sortable: true, stickyColumn: true },
  { key: "paymentStatus", header: "Status", sortable: true },
  { key: "totalAmount", header: "Amount", sortable: true, align: "right" },
]

<KiraTable
  label="Recent invoices"
  columns={columns}
  data={invoices}
  getRowId={(row) => row.invoice}
  striped
  selectable
  onSelectionChange={setSelected}
  defaultSort={{ key: "invoice", dir: "asc" }}
/>`;

function DensityDemo() {
  return (
    <div className="space-y-6">
      {(["comfortable", "compact", "dense"] as const).map((density) => (
        <div key={density}>
          <p className="text-sm font-medium mb-2 capitalize">{density}</p>
          <div className="rounded-lg border border-border">
            <Table density={density}>
              <TableHeader>
                <TableRow>
                  <TableHead>Invoice</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invoices.slice(0, 3).map((invoice) => (
                  <TableRow key={invoice.invoice}>
                    <TableCell className="font-medium">
                      {invoice.invoice}
                    </TableCell>
                    <TableCell>{invoice.paymentStatus}</TableCell>
                    <TableCell className="text-right">
                      {invoice.totalAmount}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      ))}
    </div>
  );
}

const densityCode = `<Table density="comfortable"> {/* 48px header rows */}
<Table density="compact">     {/* 40px */}
<Table density="dense">       {/* 32px — dashboards */}`;

type TableDemoState = "ready" | "initial-loading" | "refetching" | "empty";

const TABLE_STATE_OPTIONS: { value: TableDemoState; label: string }[] = [
  { value: "ready", label: "Ready" },
  { value: "initial-loading", label: "Initial load" },
  { value: "refetching", label: "Refetching" },
  { value: "empty", label: "Empty" },
];

function StatesDemo() {
  const [viewState, setViewState] = useState<TableDemoState>("ready");

  const hasRows = viewState === "ready" || viewState === "refetching";

  const isLoading =
    viewState === "initial-loading" || viewState === "refetching";

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {TABLE_STATE_OPTIONS.map((option) => (
          <Button
            key={option.value}
            size="sm"
            variant={viewState === option.value ? "default" : "outline"}
            onClick={() => setViewState(option.value)}
          >
            {option.label}
          </Button>
        ))}
      </div>
      <KiraTable
        label="Invoice states"
        columns={kiraColumns}
        data={hasRows ? invoices : []}
        getRowId={(row) => row.invoice}
        loading={isLoading}
        empty="No invoices yet — create your first one."
      />
    </div>
  );
}

const statesCode = `{/* Initial load (loading + empty data): column-aligned skeleton rows */}
<KiraTable columns={columns} data={[]} loading />

{/* Refetch (loading + existing data): keeps rows mounted, dimmed + top progress bar */}
<KiraTable columns={columns} data={data} loading />

{/* Ready: 160ms motion-safe fade-and-settle when resolving from skeleton */}
<KiraTable columns={columns} data={data} loading={false} />

{/* Empty: centered TableEmpty state when data is [] */}
<KiraTable columns={columns} data={[]} empty="No invoices yet." />`;

interface StressRow {
  id: string;
  account: string;
  notes: string | null;
  status: string;
}

const stressRows: StressRow[] = [
  {
    id: "ACC-001",
    account: "Enterprise Global Infrastructure Billing & Compliance Division",
    notes: "",
    status: "Active",
  },
  {
    id: "ACC-002",
    account: "Regional Sandbox Account",
    notes: null,
    status: "Disabled",
  },
];

const stressColumns: KiraTableColumn<StressRow>[] = [
  { key: "id", header: "Account ID", stickyColumn: true, width: "7rem" },
  { key: "account", header: "Organization Name", sortable: true },
  { key: "notes", header: "Notes" },
  { key: "status", header: "Status", align: "right" },
];

function StressDemo() {
  return (
    <div className="max-w-xs space-y-6">
      <div className="rounded-lg border border-border">
        <KiraTable
          label="Narrow invoice stress table"
          columns={stressColumns}
          data={stressRows}
          getRowId={(row) => row.id}
          density="compact"
        />
      </div>
      <div className="rounded-lg border border-border">
        <KiraTable
          label="Empty stress table"
          columns={stressColumns}
          data={[]}
          empty="No matching records in this narrow viewport."
        />
      </div>
    </div>
  );
}

const stressCode = `import { KiraTable, type KiraTableColumn } from "@/components/ui/table"

// Long labels, empty values (rendered as "—"), and horizontal scroll inside max-w-xs
<div className="max-w-xs space-y-6">
  <KiraTable
    label="Narrow invoice stress table"
    columns={stressColumns}
    data={stressRows}
    getRowId={(row) => row.id}
    density="compact"
  />
  <KiraTable
    label="Empty stress table"
    columns={stressColumns}
    data={[]}
    empty="No matching records in this narrow viewport."
  />
</div>`;

const usageCode = `import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  TableCaption,
  TableFooter,
} from "@/components/ui/table"

<Table>
  <TableHeader>
    <TableRow>
      <TableHead>Name</TableHead>
      <TableHead>Status</TableHead>
    </TableRow>
  </TableHeader>
  <TableBody>
    <TableRow>
      <TableCell>Item 1</TableCell>
      <TableCell>Active</TableCell>
    </TableRow>
  </TableBody>
</Table>`;

export default function TablePage() {
  return (
    <ComponentPage>
      <PageHeader
        title="Table"
        description="A responsive, accessible table primitive with density, sticky header/columns, headless sort + selection, and the config-driven KiraTable."
        version="v2.2.3"
      />

      <FeatureGrid features={tablePageFeatureGridFeatures} />

      <DemoTabs defaultValue="kira" tabs={tablePageDemoTabsTabs} />

      <KeyboardShortcuts
        title="Keyboard shortcuts"
        description="Table keyboard support. Data-table-specific keys (resize handles, grid navigation) are documented on the Data Table page."
        shortcuts={tablePageKeyboardShortcutsShortcuts}
      />

      <UsageBlock
        code={usageCode}
        title="Usage"
        description="Compose the Table primitives directly, or use KiraTable for config-driven sorting, selection, and states."
        notes={[
          {
            label: "KiraTable",
            body: "Use KiraTable when you want sorting, tri-state row selection, sticky columns, density persistence, and loading/empty states from a columns + data config.",
          },
        ]}
      />

      <APIReference sections={tablePageAPIReferenceSections} />

      <Changelog entries={tablePageChangelogEntries} />
    </ComponentPage>
  );
}

// Static demo metadata stays co-located and follows its source constants.
const tablePageFeatureGridFeatures = [
  {
    title: "Responsive",
    description:
      "Built with overflow container for horizontal scrolling on smaller screens, ensuring data remains accessible.",
  },
  {
    title: "Accessible",
    description:
      "Proper HTML table semantics with scope attributes, ARIA support for grid role tables, and keyboard navigation.",
  },
  {
    title: "Customizable",
    description:
      "Support for striped rows, bordered cells, row selection states, and virtualized table props.",
  },
] satisfies ReactComponentProps<typeof FeatureGrid>["features"];

const tablePageDemoTabsTabs = [
  {
    value: "kira",
    label: "KiraTable",
    group: "KiraTable",
    demo: (
      <DemoWrapper
        title="KiraTable"
        description="Config-driven table: pass columns + data and get sorting, tri-state selection, sticky columns, loading and empty states for free. Set persistKey to save the density preference to localStorage (kira-table:<key>) and restore it on reload."
        code={kiraCode}
      >
        <KiraTableDemo />
      </DemoWrapper>
    ),
  },
  {
    value: "states",
    label: "Loading & Empty",
    group: "KiraTable",
    demo: (
      <DemoWrapper
        title="Loading & Empty States"
        description="Four-state loading transitions: initial skeleton rows when empty, non-collapsing dimmed rows with a top refetch bar when rows exist, a 160ms motion-safe reveal into ready data, and a centered TableEmpty state."
        code={statesCode}
      >
        <StatesDemo />
      </DemoWrapper>
    ),
  },
  {
    value: "basic",
    label: "Basic",
    group: "Core",
    demo: (
      <DemoWrapper
        title="Basic Table"
        description="Simple table with header and body sections for displaying tabular data."
        code={basicCode}
      >
        <BasicDemo />
      </DemoWrapper>
    ),
  },
  {
    value: "variants",
    label: "Variants",
    group: "Core",
    demo: (
      <DemoWrapper
        title="Table Variants"
        description="Different table configurations including caption and footer options."
        code={variantsCode}
      >
        <VariantsDemo />
      </DemoWrapper>
    ),
  },
  {
    value: "density",
    label: "Density",
    group: "Core",
    demo: (
      <DemoWrapper
        title="Density"
        description="Three row heights via the density prop — comfortable, compact, and dense for data-heavy dashboards."
        code={densityCode}
      >
        <DensityDemo />
      </DemoWrapper>
    ),
  },
  {
    value: "striped",
    label: "Striped",
    group: "Core",
    demo: (
      <DemoWrapper
        title="Striped Table"
        description="Alternate row colors with the striped prop for better readability of large datasets."
        code={stripedCode}
      >
        <StripedDemo />
      </DemoWrapper>
    ),
  },
  {
    value: "hover",
    label: "Hover",
    group: "Behavior",
    demo: (
      <DemoWrapper
        title="Hover States"
        description="Rows with hover states for better interaction feedback and visual emphasis."
        code={hoverCode}
      >
        <HoverDemo />
      </DemoWrapper>
    ),
  },
  {
    value: "borderless",
    label: "Borderless",
    group: "Behavior",
    demo: (
      <DemoWrapper
        title="Borderless Table"
        description="Clean table variant without cell borders for a minimal design."
        code={borderlessCode}
      >
        <BorderlessDemo />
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
        description="Long labels, empty cell values, sticky columns, and empty state inside a narrow max-w-xs container."
        code={stressCode}
      >
        <StressDemo />
      </DemoWrapper>
    ),
  },
] satisfies ReactComponentProps<typeof DemoTabs>["tabs"];

const tablePageAPIReferenceSections = [
  {
    title: "Table",
    props: [
      {
        prop: "density",
        type: "'comfortable' | 'compact' | 'dense'",
        default: "comfortable",
        description: "Row height / cell padding preset.",
      },
      {
        prop: "stickyHeader",
        type: "boolean",
        default: "false",
        description:
          "Freeze the header while the body scrolls (needs the scroll container).",
      },
      {
        prop: "label",
        type: "string",
        default: "-",
        description:
          "Accessible name for the scroll region; makes the wrapper a focusable role='region' (WCAG 2.1.1).",
      },
      {
        prop: "striped",
        type: "boolean",
        default: "false",
        description: "Apply alternating row colors for better readability.",
      },
      {
        prop: "bordered",
        type: "boolean",
        default: "false",
        description: "Add borders to all cells in the table.",
      },
      {
        prop: "isGrid",
        type: "boolean",
        default: "false",
        description:
          "Use role='grid' for interactive data tables with keyboard navigation.",
      },
      {
        prop: "ariaColCount",
        type: "number",
        default: "-",
        description: "For virtualized tables, indicate total column count.",
      },
      {
        prop: "ariaRowCount",
        type: "number",
        default: "-",
        description: "For virtualized tables, indicate total row count.",
      },
      {
        prop: "containerClassName",
        type: "string",
        default: "-",
        description: "Additional CSS classes for the overflow scroll wrapper.",
      },
      {
        prop: "containerRef",
        type: "Ref<HTMLDivElement>",
        default: "-",
        description: "Ref forwarded to the overflow scroll wrapper.",
      },
      {
        prop: "containerStyle",
        type: "CSSProperties",
        default: "-",
        description: "Inline styles applied to the overflow scroll wrapper.",
      },
      {
        prop: "className",
        type: "string",
        default: "-",
        description: "Additional CSS classes for custom styling.",
      },
    ],
  },
  {
    title: "TableHeader",
    props: [
      {
        prop: "className",
        type: "string",
        default: "-",
        description: "Additional CSS classes for the thead element.",
      },
    ],
  },
  {
    title: "TableBody",
    props: [
      {
        prop: "className",
        type: "string",
        default: "-",
        description: "Additional CSS classes for the tbody element.",
      },
    ],
  },
  {
    title: "TableRow",
    props: [
      {
        prop: "isSelected",
        type: "boolean",
        default: "false",
        description: "For selectable rows, indicate selection state.",
      },
      {
        prop: "isGridRow",
        type: "boolean",
        default: "false",
        description: "For grid role tables.",
      },
      {
        prop: "stripe",
        type: "'even' | 'odd'",
        default: "-",
        description: "Explicit stripe parity override for virtualized rows.",
      },
      {
        prop: "className",
        type: "string",
        default: "-",
        description: "Additional CSS classes for the tr element.",
      },
    ],
  },
  {
    title: "TableHead",
    props: [
      {
        prop: "scope",
        type: "'col' | 'row' | 'colgroup' | 'rowgroup'",
        default: "col",
        description:
          "Scope for accessibility - defaults to 'col' for column headers.",
      },
      {
        prop: "ariaSort",
        type: "'ascending' | 'descending' | 'none' | 'other'",
        default: "-",
        description: "For sortable columns, indicate current sort direction.",
      },
      {
        prop: "isGridCell",
        type: "boolean",
        default: "false",
        description: "For grid role tables.",
      },
      {
        prop: "stickyColumn",
        type: "boolean | 'start' | 'end'",
        default: "-",
        description: "Pin this header cell to the start or end edge.",
      },
      {
        prop: "stickyOffset",
        type: "string",
        default: "-",
        description:
          "CSS offset from the pinned edge for stacked sticky columns.",
      },
      {
        prop: "stickyEdge",
        type: "boolean",
        default: "true",
        description:
          "Draw the edge divider on the scrolling side of a pinned column.",
      },
      {
        prop: "className",
        type: "string",
        default: "-",
        description: "Additional CSS classes for the th element.",
      },
    ],
  },
  {
    title: "TableCell",
    props: [
      {
        prop: "isGridCell",
        type: "boolean",
        default: "false",
        description: "For grid role tables.",
      },
      {
        prop: "stickyColumn",
        type: "boolean | 'start' | 'end'",
        default: "-",
        description: "Pin this cell to the start or end edge.",
      },
      {
        prop: "stickyOffset",
        type: "string",
        default: "-",
        description:
          "CSS offset from the pinned edge for stacked sticky columns.",
      },
      {
        prop: "stickyEdge",
        type: "boolean",
        default: "true",
        description:
          "Draw the edge divider on the scrolling side of a pinned column.",
      },
      {
        prop: "className",
        type: "string",
        default: "-",
        description: "Additional CSS classes for the td element.",
      },
    ],
  },
  {
    title: "SortableTableHead",
    props: [
      {
        prop: "sortState",
        type: "'asc' | 'desc' | 'none'",
        default: "'none'",
        description: "Current sort direction reflected in aria-sort and icon.",
      },
      {
        prop: "onSort",
        type: "() => void",
        default: "-",
        description: "Handler invoked when the sort button is activated.",
      },
      {
        prop: "align",
        type: "'left' | 'center' | 'right'",
        default: "'left'",
        description: "Horizontal alignment of the header button content.",
      },
      {
        prop: "sortLabel",
        type: "string",
        default: "-",
        description:
          "Accessible column name when children is not a plain string.",
      },
    ],
  },
  {
    title: "TableEmpty",
    props: [
      {
        prop: "colSpan",
        type: "number",
        default: "-",
        description: "Number of table columns the empty row should span.",
      },
      {
        prop: "message",
        type: "ReactNode",
        default: "'No results.'",
        description: "Empty state text or node.",
      },
      {
        prop: "icon",
        type: "ReactNode",
        default: "IconInbox",
        description: "Optional icon rendered above the message.",
      },
      {
        prop: "action",
        type: "ReactNode",
        default: "-",
        description:
          "Optional call-to-action control rendered below the message.",
      },
    ],
  },
  {
    title: "TableSkeleton",
    props: [
      {
        prop: "columns",
        type: "number",
        default: "-",
        description: "Number of skeleton cells per row.",
      },
      {
        prop: "rows",
        type: "number",
        default: "5",
        description: "Number of placeholder shimmer rows to render.",
      },
    ],
  },
  {
    title: "KiraTable",
    props: [
      {
        prop: "columns",
        type: "KiraTableColumn<T>[]",
        default: "-",
        description:
          "Column config: { key, header, align?, stickyColumn?, width?, sortable?, cell? }.",
      },
      {
        prop: "data",
        type: "T[]",
        default: "-",
        description: "Row data; rendered via each column's key or cell().",
      },
      {
        prop: "caption",
        type: "ReactNode",
        default: "-",
        description: "Optional table caption.",
      },
      {
        prop: "density",
        type: "'comfortable' | 'compact' | 'dense'",
        default: "'comfortable'",
        description: "Row density preset.",
      },
      {
        prop: "striped",
        type: "boolean",
        default: "false",
        description: "Apply alternating row stripes.",
      },
      {
        prop: "bordered",
        type: "boolean",
        default: "false",
        description: "Add vertical and outer cell borders.",
      },
      {
        prop: "stickyHeader",
        type: "boolean",
        default: "false",
        description: "Keep the header fixed while scrolling vertically.",
      },
      {
        prop: "label",
        type: "string",
        default: "-",
        description: "Accessible name for the focusable scroll region.",
      },
      {
        prop: "selectable",
        type: "boolean",
        default: "false",
        description:
          "Add a leading checkbox column with a tri-state select-all header.",
      },
      {
        prop: "getRowId",
        type: "(row: T) => string",
        default: "-",
        description: "Derive a stable row identifier for keys and selection.",
      },
      {
        prop: "loading",
        type: "boolean",
        default: "false",
        description:
          "Shows TableSkeleton when data is empty; keeps rows mounted at reduced opacity with a top refetch bar when rows already exist.",
      },
      {
        prop: "loadingRows",
        type: "number",
        default: "5",
        description: "Number of skeleton rows shown while loading.",
      },
      {
        prop: "empty",
        type: "ReactNode",
        default: "'No results.'",
        description: "Message shown when data is empty.",
      },
      {
        prop: "defaultSort",
        type: "{ key: keyof T; dir: SortDirection }",
        default: "-",
        description: "Initial sort column and direction.",
      },
      {
        prop: "persistKey",
        type: "string",
        default: "-",
        description:
          "Persist the density preference under localStorage key kira-table:<key> and restore it on mount.",
      },
      {
        prop: "onSelectionChange",
        type: "(ids: string[]) => void",
        default: "-",
        description: "Called with selected row ids (needs getRowId).",
      },
      {
        prop: "className",
        type: "string",
        default: "-",
        description: "Additional CSS classes for the table element.",
      },
      {
        prop: "containerClassName",
        type: "string",
        default: "-",
        description: "Additional CSS classes for the overflow scroll wrapper.",
      },
    ],
  },
  {
    title: "TableFooter",
    props: [
      {
        prop: "className",
        type: "string",
        default: "-",
        description: "Additional CSS classes for the tfoot element.",
      },
    ],
  },
  {
    title: "TableCaption",
    props: [
      {
        prop: "className",
        type: "string",
        default: "-",
        description: "Additional CSS classes for the caption element.",
      },
    ],
  },
] satisfies ReactComponentProps<typeof APIReference>["sections"];

const tablePageChangelogEntries = [
  {
    version: "2.2.3",
    date: "11 December 2026",
    changes: [
      {
        type: "changed",
        title:
          "4-state loading transitions, sticky focus clearance, and numeric alignment",
        description:
          "KiraTable now keeps existing rows mounted at reduced opacity with a top refetch bar during subsequent loads instead of collapsing to skeletons, adds a unified 160ms motion-safe reveal from skeleton to data, disables Select All when empty, applies tabular-nums to right-aligned columns, and adds scroll-padding-block-start to sticky-header Table containers.",
      },
    ],
  },
  {
    version: "2.2.2",
    date: "09 December 2026",
    changes: [
      {
        type: "fixed",
        title:
          "Explicit row striping, empty-column guard, and safe sorting/persistence",
        description:
          "TableRow now maps its stripe prop to data-stripe instead of forwarding an invalid DOM attribute, fixing striping for expanded and virtualized rows. Also guarded KiraTable default row IDs when columns is empty, handled NaN/invalid Date comparisons in useTableSort, and recovered cleanly from corrupted localStorage JSON in useDensityPersistence.",
      },
    ],
  },
  {
    version: "2.2.1",
    date: "20 November 2026",
    changes: [
      {
        type: "changed",
        title: "Header and body cells no longer wrap",
        description:
          "TableHead and TableCell carry whitespace-nowrap, so a column sizes to its content instead of breaking phrases mid-word at narrow widths. Long free text is now your call: give the cell a max width and whitespace-normal.",
      },
    ],
  },
  {
    version: "2.2.0",
    date: "23 October 2026",
    changes: [
      {
        type: "changed",
        title: "Row paint model (pinned cells match their row)",
        description:
          "Row states (selected > hover > stripe) resolve through a --row-tint CSS-variable fallback chain; rows paint translucent color-mix(in oklab) while pinned cells paint the same tint opaquely over --table-surface (color-mix in srgb), so pinned cells are pixel-identical to the rest of the row and transition together.",
      },
      {
        type: "changed",
        title: "border-collapse → border-separate",
        description:
          "Collapsed borders are painted by the table, not the cell, so row lines vanished under pinned columns and the sticky header lost its bottom line. Cells now own their borders.",
      },
      {
        type: "added",
        title: "Density persistence (persistKey) + shared record format",
        description:
          "KiraTable persistKey saves the density preference under localStorage key kira-table:<key> (SSR-safe, storage-event synced). Data Table's useTableStatePersistence writes the same record prefix, so a KiraTable and a DataTable can share one key.",
      },
      {
        type: "added",
        title: "RTL-aware sticky pinning",
        description:
          "stickyColumn accepts 'start' | 'end' (true = start) and pins via inset-inline-start/end, so pinned columns follow dir=\"rtl\"; --kt-offset offsets stacked pinned columns.",
      },
      {
        type: "fixed",
        title: "Empty values stay last in both sort directions",
        description:
          "useTableSort previously flipped null/undefined values to the top on descending sorts; they now stay last in both directions.",
      },
      {
        type: "fixed",
        title: "containerStyle / containerRef reach the scroll wrapper",
        description:
          "Both props were declared on Table but never destructured, so they fell through to the <table> element and were dropped: virtualized containers got no height and scroll refs never attached. They now apply to the overflow wrapper div.",
      },
    ],
  },
  {
    version: "2.1.0",
    date: "22 October 2026",
    changes: [
      {
        type: "fixed",
        title: "Sticky header paints above sticky columns",
        description:
          "With stickyHeader + stickyColumn, header cells now use z-20 so body sticky cells can never paint over them during horizontal scroll.",
      },
      {
        type: "fixed",
        title: "Stale selection ids pruned",
        description:
          "useRowSelection drops ids for rows removed from data during render; onSelectionChange no longer emits removed rows.",
      },
    ],
  },
  {
    version: "2.0.0",
    date: "22 July 2026",
    changes: [
      {
        type: "added",
        title: "KiraTable mega-component",
        description:
          "Config-driven columns + data with headless sort, tri-state row selection, sticky columns, loading and empty states.",
      },
      {
        type: "added",
        title: "Density, sticky header & sticky columns",
        description:
          "density prop (comfortable/compact/dense) via cva, stickyHeader, and a stickyColumn prop on TableHead/TableCell.",
      },
      {
        type: "added",
        title: "SortableTableHead + useTableSort / useRowSelection",
        description:
          "Nested-button sortable header (aria-sort on th, direction in aria-label) and two headless hooks powering KiraTable.",
      },
      {
        type: "added",
        title: "TableEmpty & TableSkeleton",
        description:
          "Centered empty-state row and aria-hidden shimmer rows using the animate-skeleton-wave keyframe.",
      },
      {
        type: "added",
        title: "Focusable scroll region",
        description:
          "label prop makes the overflow wrapper a keyboard-focusable role='region' (WCAG 2.1.1).",
      },
      {
        type: "fixed",
        title: "Reduced-motion row hover",
        description:
          "Row hover transition is now gated behind useReducedMotion().",
      },
    ],
  },
] satisfies ReactComponentProps<typeof Changelog>["entries"];

const tablePageKeyboardShortcutsShortcuts = [
  {
    keys: "Tab",
    description:
      "Focus the scroll region (when the label prop is set) — region is focusable for keyboard scrolling",
  },
  {
    keys: "Enter / Space",
    description: "Activate a focused sort header button (SortableTableHead)",
  },
  {
    keys: "Space",
    description:
      "Toggle row / select-all checkboxes (inherited from Base UI Checkbox)",
  },
] satisfies ReactComponentProps<typeof KeyboardShortcuts>["shortcuts"];
