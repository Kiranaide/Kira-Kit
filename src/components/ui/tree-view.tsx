import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import {
  IconCheck,
  IconChevronRight,
  IconFile,
  IconFolder,
  IconFolderOpen,
  IconMinus,
} from "@tabler/icons-react";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";

export interface TreeNode {
  id: string;
  name: string;
  icon?: React.ReactNode;
  children?: TreeNode[];
  isFile?: boolean;
  disabled?: boolean;
  disabledReason?: string;
}

const treeViewVariants = cva("min-w-0 text-sm", {
  variants: {
    size: {
      default: "[&_[data-slot=tree-view-row]]:min-h-9",
      sm: "[&_[data-slot=tree-view-row]]:min-h-8",
    },
  },
  defaultVariants: { size: "default" },
});

interface TreeViewProps extends VariantProps<typeof treeViewVariants> {
  data: TreeNode[];
  defaultExpandedNodes?: string[];
  expandedNodes?: string[];
  onExpandedNodesChange?: (ids: string[]) => void;
  defaultSelectedNodes?: string[];
  selectedNodes?: string[];
  onSelectionChange?: (ids: string[]) => void;
  onSelect?: (node: TreeNode) => void;
  selectionMode?: "single" | "multiple";
  showLines?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  loading?: boolean;
  emptyMessage?: string;
  /** Matches node names and reveals their ancestors without changing saved expansion. */
  filter?: string;
  "aria-label"?: string;
  "aria-describedby"?: string;
  className?: string;
}

// React calls ref cleanup before removing a focused row. Preserve its ancestry
// so externally controlled collapse can restore focus after the DOM commit.
function preserveTreeFocus(element: HTMLDivElement | null) {
  if (!element) return;

  return () => {
    if (element.ownerDocument.activeElement !== element) return;

    const tree = element.closest('[role="tree"]');
    const ancestors: HTMLElement[] = [];

    let parent =
      element.parentElement?.closest<HTMLElement>('[role="treeitem"]');

    while (parent) {
      ancestors.push(parent);
      parent = parent.parentElement?.closest<HTMLElement>('[role="treeitem"]');
    }

    queueMicrotask(() => {
      if (element.isConnected || !tree?.isConnected) return;

      if (element.ownerDocument.activeElement !== element.ownerDocument.body)
        return;

      const target =
        ancestors.find(
          (item) => item.isConnected && item.getClientRects().length > 0,
        ) ?? tree.querySelector<HTMLElement>('[role="treeitem"][tabindex="0"]');

      target?.focus();
    });
  };
}

const EMPTY_IDS: string[] = [];

type TreeViewModelProps = Omit<
  TreeViewProps,
  | "size"
  | "className"
  | "loading"
  | "emptyMessage"
  | "aria-label"
  | "aria-describedby"
> & {
  selectionMode: "single" | "multiple";
  showLines: boolean;
  disabled: boolean;
  readOnly: boolean;
};

function useTreeViewModel({
  data,
  defaultExpandedNodes = EMPTY_IDS,
  expandedNodes: controlledExpanded,
  onExpandedNodesChange,
  defaultSelectedNodes = EMPTY_IDS,
  selectedNodes: controlledSelected,
  onSelectionChange,
  onSelect,
  selectionMode,
  showLines,
  disabled,
  readOnly,
  filter = "",
}: TreeViewModelProps) {
  const reduced = useReducedMotion();
  const readOnlyDescriptionId = React.useId();

  const [localExpanded, setLocalExpanded] =
    React.useState(defaultExpandedNodes);

  const [localSelected, setLocalSelected] =
    React.useState(defaultSelectedNodes);

  const [active, setActive] = React.useState<string | null>(null);
  const [keyboardDisclosure, setKeyboardDisclosure] = React.useState(false);
  const rootRef = React.useRef<HTMLDivElement>(null);
  const typeahead = React.useRef({ text: "", time: 0 });
  const expanded = new Set(controlledExpanded ?? localExpanded);
  const selected = new Set(controlledSelected ?? localSelected);
  const query = filter.trim().toLocaleLowerCase();

  const catalog = createTreeViewCatalog(data, query, expanded, selected);
  const { visible } = catalog;

  const focusId = visible.some((item) => item.node.id === active)
    ? active
    : (visible.find((item) => selected.has(item.node.id))?.node.id ??
      visible[0]?.node.id);

  const focus = (id?: string) => {
    if (!id) return;
    setActive(id);

    const element = Array.from(
      rootRef.current?.querySelectorAll<HTMLElement>('[role="treeitem"]') ?? [],
    ).find((item) => item.dataset.nodeId === id);

    element?.focus();
  };

  const changeExpansion = (id: string, open: boolean) => {
    if (disabled || query) return;
    const next = new Set(expanded);

    if (open) next.add(id);
    else next.delete(id);

    if (controlledExpanded === undefined) setLocalExpanded([...next]);
    onExpandedNodesChange?.([...next]);
  };

  const select = (node: TreeNode) => {
    if (disabled || node.disabled || readOnly) return;
    const ids = treeViewSelection(data, node, selected, selectionMode, catalog);

    if (controlledSelected === undefined) setLocalSelected(ids);
    onSelectionChange?.(ids);
    onSelect?.(node);
  };

  return {
    data,
    selectionMode,
    showLines,
    disabled,
    readOnly,
    ...catalog,
    query,
    expanded,
    selected,
    reduced,
    readOnlyDescriptionId,
    rootRef,
    typeahead,
    keyboardDisclosure,
    setKeyboardDisclosure,
    setActive,
    focusId,
    focus,
    changeExpansion,
    select,
  };
}

type TreeViewModel = ReturnType<typeof useTreeViewModel>;

function TreeView({
  size,
  className,
  loading = false,
  emptyMessage = "No items to display.",
  "aria-label": ariaLabel = "Files",
  "aria-describedby": describedBy,
  selectionMode = "single",
  showLines = true,
  disabled = false,
  readOnly = false,
  ...modelProps
}: TreeViewProps) {
  const model = useTreeViewModel({
    ...modelProps,
    selectionMode,
    showLines,
    disabled,
    readOnly,
  });

  return (
    <div
      data-slot="tree-view"
      className={cn(treeViewVariants({ size }), className)}
    >
      {readOnly && (
        <span
          id={model.readOnlyDescriptionId}
          data-slot="tree-view-readonly-description"
          className="sr-only"
        >
          Read only. Browse folders; selection cannot be changed.
        </span>
      )}
      <TreeViewContents
        model={model}
        loading={loading}
        emptyMessage={emptyMessage}
        ariaLabel={ariaLabel}
        describedBy={describedBy}
      />
    </div>
  );
}

interface KiraTreeViewProps extends Omit<TreeViewProps, "filter"> {
  title?: string;
  searchLabel?: string;
}

function KiraTreeView({
  title = "Documents",
  searchLabel = "Find documents",
  selectedNodes,
  defaultSelectedNodes = EMPTY_IDS,
  onSelectionChange,
  className,
  ...props
}: KiraTreeViewProps) {
  const [query, setQuery] = React.useState("");

  const [localSelected, setLocalSelected] =
    React.useState(defaultSelectedNodes);

  const ids = selectedNodes ?? localSelected;
  const inputId = React.useId();
  const inputRef = React.useRef<HTMLInputElement>(null);

  const buildSearch = () => (
    <div data-slot="kira-tree-view-search" className="space-y-2">
      <label htmlFor={inputId} className="text-sm font-medium">
        {searchLabel}
      </label>
      <div className="flex gap-2">
        <Input
          className="border-muted-foreground focus-visible:border-primary focus-visible:ring-primary"
          ref={inputRef}
          id={inputId}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          disabled={props.disabled || props.loading}
        />
        {query && (
          <Button
            variant="outline"
            className="focus-visible:ring-primary"
            onClick={() => {
              setQuery("");
              inputRef.current?.focus();
            }}
          >
            Clear
          </Button>
        )}
      </div>
    </div>
  );

  const buildTree = () => (
    <TreeView
      {...props}
      aria-label={props["aria-label"] ?? title}
      filter={query}
      selectedNodes={ids}
      onSelectionChange={(next) => {
        setLocalSelected(next);
        onSelectionChange?.(next);
      }}
    />
  );

  return (
    <section
      data-slot="kira-tree-view"
      aria-label={title}
      className={cn("min-w-0 space-y-4", className)}
    >
      <h2 data-slot="kira-tree-view-title" className="font-medium">
        {title}
      </h2>
      {buildSearch()}
      {buildTree()}
      <output
        data-slot="kira-tree-view-status"

        className="block text-sm text-muted-foreground tabular-nums"
      >
        {ids.length} items selected{query ? ` · Filter: ${query}` : ""}
      </output>
    </section>
  );
}

export { TreeView, KiraTreeView, treeViewVariants };

export type { TreeViewProps, KiraTreeViewProps };

function TreeViewToggle({
  node,
  open,
  model: { disabled, query, setKeyboardDisclosure, focus, reduced },
}: {
  node: TreeNode;
  open: boolean;
  model: TreeViewModel;
}) {
  return (
    <CollapsibleTrigger
      showArrow={false}
      size="xs"
      data-slot="tree-view-toggle"
      tabIndex={-1}
      disabled={disabled || Boolean(query)}
      aria-label={`Toggle ${node.name}`}
      onClick={(event) => {
        event.stopPropagation();
        setKeyboardDisclosure(false);
        focus(node.id);
      }}
      className="flex size-6 min-h-6 w-6 shrink-0 items-center justify-center rounded-sm p-0"
    >
      <IconChevronRight
        aria-hidden="true"
        className={cn(
          "mx-auto block size-4",
          { "rotate-90": open },
          { "transition-transform duration-150": !reduced },
        )}
      />
    </CollapsibleTrigger>
  );
}

function TreeViewContents({
  model,
  loading,
  emptyMessage,
  ariaLabel,
  describedBy,
}: {
  model: TreeViewModel;
  loading: boolean;
  emptyMessage: string;
  ariaLabel: string;
  describedBy?: string;
}) {
  const {
    visible,
    rootRef,
    readOnly,
    readOnlyDescriptionId,
    selectionMode,
    disabled,
    data,
    query,
  } = model;

  if (loading) {
    return (
      <output
        data-slot="tree-view-loading"
        className="block min-h-24 p-4 text-muted-foreground"
      >
        Loading items…
      </output>
    );
  }

  if (visible.length) {
    return (
      <div
        ref={rootRef}
        role="tree"
        aria-label={ariaLabel}
        aria-describedby={
          [describedBy, readOnly ? readOnlyDescriptionId : undefined]
            .filter(Boolean)
            .join(" ") || undefined
        }
        aria-multiselectable={selectionMode === "multiple" || undefined}
        aria-disabled={disabled || undefined}
        data-readonly={readOnly || undefined}
        data-slot="tree-view-root"
      >
        <TreeViewNodes nodes={data} level={1} model={model} />
      </div>
    );
  }

  return (
    <output
      data-slot="tree-view-empty"
      className="block min-h-24 p-4 text-muted-foreground"
    >
      {query ? "No matching items. Try another search." : emptyMessage}
    </output>
  );
}

function createTreeViewCatalog(
  data: TreeNode[],
  query: string,
  expanded: Set<string>,
  selected: Set<string>,
) {
  const matches = (node: TreeNode): boolean =>
    node.name.toLocaleLowerCase().includes(query) ||
    Boolean(node.children?.some(matches));

  const childrenOf = (node: TreeNode): TreeNode[] =>
    node.isFile ? [] : (node.children ?? []);

  const available = (node: TreeNode): TreeNode[] =>
    node.disabled ? [] : [node, ...childrenOf(node).flatMap(available)];

  const checked = (node: TreeNode): boolean => {
    if (node.disabled) return selected.has(node.id);
    const children = childrenOf(node).filter((child) => !child.disabled);

    return children.length ? children.every(checked) : selected.has(node.id);
  };

  const partial = (node: TreeNode): boolean =>
    childrenOf(node).some(
      (child) => !child.disabled && (checked(child) || partial(child)),
    );

  const visible: { node: TreeNode; parent?: string }[] = [];

  const collect = (nodes: TreeNode[], parent?: string) => {
    for (const node of nodes) {
      if (query && !matches(node)) continue;
      visible.push({ node, parent });

      if (query || expanded.has(node.id)) collect(childrenOf(node), node.id);
    }
  };

  collect(data);

  return { childrenOf, available, matches, checked, partial, visible };
}

function treeViewSelection(
  data: TreeNode[],
  node: TreeNode,
  selected: Set<string>,
  selectionMode: "single" | "multiple",
  { checked, available, childrenOf }: ReturnType<typeof createTreeViewCatalog>,
) {
  let ids: string[];

  if (selectionMode === "single") ids = [node.id];
  else {
    const next = new Set(selected);
    const remove = checked(node);

    for (const item of available(node)) {
      if (remove) next.delete(item.id);
      else next.add(item.id);
    }

    // Reconcile enabled descendants, including nodes in collapsed branches.
    data.forEach((item) => reconcileTreeSelection(item, next, childrenOf));
    ids = [...next];
  }

  return ids;
}

function reconcileTreeSelection(
  item: TreeNode,
  next: Set<string>,
  childrenOf: (node: TreeNode) => TreeNode[],
): boolean {
  if (item.disabled) {
    childrenOf(item).forEach((child) =>
      reconcileTreeSelection(child, next, childrenOf),
    );

    return true;
  }

  const children = childrenOf(item).filter((child) => !child.disabled);

  if (!children.length) return next.has(item.id);

  const results = childrenOf(item).map((child) =>
    reconcileTreeSelection(child, next, childrenOf),
  );

  const all = results.every(Boolean);

  if (all) next.add(item.id);
  else next.delete(item.id);

  return all;
}

function treeViewKeydown(
  event: React.KeyboardEvent<HTMLDivElement>,
  node: TreeNode,
  model: TreeViewModel,
) {
  const {
    visible,
    childrenOf,
    query,
    expanded,
    changeExpansion,
    setKeyboardDisclosure,
    select,
  } = model;

  event.stopPropagation();
  const index = visible.findIndex((item) => item.node.id === node.id);
  const branch = childrenOf(node).length > 0;
  const open = Boolean(query) || expanded.has(node.id);

  if (treeViewArrowKey(event, node, model, index, branch, open)) return;

  switch (event.key) {
    case "Enter":
      event.preventDefault();
      setKeyboardDisclosure(true);

      if (branch) changeExpansion(node.id, !open);
      else select(node);
      break;
    case " ":
      event.preventDefault();
      select(node);
      break;
    default:
      treeViewTypeahead(event, model, index);
  }
}

function treeViewArrowKey(
  event: React.KeyboardEvent<HTMLDivElement>,
  node: TreeNode,
  model: TreeViewModel,
  index: number,
  branch: boolean,
  open: boolean,
) {
  const { visible, focus } = model;

  const positions = new Map([
    ["ArrowDown", visible[index + 1]?.node.id],
    ["ArrowUp", visible[index - 1]?.node.id],
    ["Home", visible[0]?.node.id],
    ["End", visible.at(-1)?.node.id],
  ]);

  if (positions.has(event.key)) {
    event.preventDefault();
    focus(positions.get(event.key));

    return true;
  }

  return treeViewBranchKey(event, node, model, index, branch, open);
}

function treeViewBranchKey(
  event: React.KeyboardEvent<HTMLDivElement>,
  node: TreeNode,
  model: TreeViewModel,
  index: number,
  branch: boolean,
  open: boolean,
) {
  const { visible, focus, changeExpansion, query } = model;

  if (event.key === "ArrowRight") {
    event.preventDefault();

    if (branch) {
      if (open) focus(visible[index + 1]?.node.id);
      else changeExpansion(node.id, true);
    }

    return true;
  }

  if (event.key !== "ArrowLeft") return false;
  event.preventDefault();

  if (branch && open && !query) changeExpansion(node.id, false);
  else focus(visible[index]?.parent);

  return true;
}

function treeViewTypeahead(
  event: React.KeyboardEvent<HTMLDivElement>,
  { visible, typeahead, focus }: TreeViewModel,
  index: number,
) {
  if (event.key.length !== 1 || event.ctrlKey || event.metaKey || event.altKey)
    return;
  const now = event.timeStamp;

  const text =
    (now - typeahead.current.time < 700 ? typeahead.current.text : "") +
    event.key.toLocaleLowerCase();

  typeahead.current = { text, time: now };

  const prefix = [...text].every((char) => char === text[0]) ? text[0] : text;

  const ordered = [...visible.slice(index + 1), ...visible.slice(0, index + 1)];

  focus(
    ordered.find((item) =>
      item.node.name.toLocaleLowerCase().startsWith(prefix),
    )?.node.id,
  );
}

function TreeViewNodes({
  nodes,
  level,
  model,
}: {
  nodes: TreeNode[];
  level: number;
  model: TreeViewModel;
}) {
  const filtered = nodes.filter((node) => !model.query || model.matches(node));

  return filtered.map((node, index) => (
    <TreeViewNode
      key={node.id}
      node={node}
      index={index}
      count={filtered.length}
      level={level}
      model={model}
    />
  ));
}

type TreeViewNodeProps = {
  node: TreeNode;
  index: number;
  count: number;
  level: number;
  model: TreeViewModel;
};

function TreeViewNode({ node, index, count, level, model }: TreeViewNodeProps) {
  const {
    selectionMode,
    focusId,
    keyboardDisclosure,
    changeExpansion,
    showLines,
  } = model;

  const { children, branch, open, isChecked, mixed, unavailable, ariaChecked } =
    treeViewNodeState(node, model);

  return (
    <Collapsible
      key={node.id}
      ref={preserveTreeFocus}
      motion={!keyboardDisclosure}
      open={open}
      onOpenChange={(value) => changeExpansion(node.id, value)}
      role="treeitem"
      data-slot="tree-view-item"
      data-node-id={node.id}
      aria-label={
        node.disabledReason ? `${node.name}. ${node.disabledReason}` : node.name
      }
      aria-level={level}
      aria-posinset={index + 1}
      aria-setsize={count}
      aria-expanded={branch ? open : undefined}
      aria-selected={selectionMode === "single" ? isChecked : undefined}
      aria-checked={ariaChecked}
      aria-disabled={unavailable || undefined}
      tabIndex={node.id === focusId ? 0 : -1}
      {...treeViewNodeEvents(node, model, branch, open)}
      className="outline-none [&:focus-visible>[data-slot=tree-view-row]]:ring-2 [&:focus-visible>[data-slot=tree-view-row]]:ring-primary [&:focus-visible>[data-slot=tree-view-row]]:ring-inset"
    >
      <TreeViewRow
        node={node}
        level={level}
        model={model}
        branch={branch}
        open={open}
        isChecked={isChecked}
        mixed={mixed}
        unavailable={unavailable}
      />
      {branch && (
        <CollapsibleContent
          size="none"
          data-slot="tree-view-group"
          // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- This generic ARIA group preserves the custom composite layout without fieldset defaults or form semantics.
          role="group"
          className="relative"
        >
          {showLines && (
            <span
              data-slot="tree-view-guide"
              aria-hidden="true"
              className="pointer-events-none absolute top-0 bottom-4 border-s border-border/60"
              style={{ insetInlineStart: `${(level - 1) * 20 + 16}px` }}
            />
          )}
          <TreeViewNodes nodes={children} level={level + 1} model={model} />
        </CollapsibleContent>
      )}
    </Collapsible>
  );
}

function TreeViewRow({
  node,
  level,
  model,
  branch,
  open,
  isChecked,
  mixed,
  unavailable,
}: {
  node: TreeNode;
  level: number;
  model: TreeViewModel;
  branch: boolean;
  open: boolean;
  isChecked: boolean;
  mixed: boolean;
  unavailable: boolean | undefined;
}) {
  const { selectionMode, reduced } = model;
  const folderIcon = open ? IconFolderOpen : IconFolder;
  const Icon = node.isFile ? IconFile : folderIcon;

  return (
    <div
      data-slot="tree-view-row"
      className={cn(
        "relative mb-0.5 grid min-w-0 cursor-default items-center gap-x-1 rounded-sm pe-1 py-0.5 hover:bg-muted/40",
        selectionMode === "multiple"
          ? "grid-cols-[1.5rem_1.5rem_1.5rem_minmax(0,1fr)]"
          : "grid-cols-[1.5rem_1.5rem_minmax(0,1fr)]",
        { "font-medium": isChecked },
        { "bg-muted/50": isChecked && selectionMode === "single" },
        { "text-muted-foreground": unavailable },
        { "transition-colors duration-150": !reduced },
      )}
      style={{
        paddingInlineStart: `${(level - 1) * 20 + 4}px`,
      }}
    >
      {branch ? (
        <TreeViewToggle node={node} open={open} model={model} />
      ) : (
        <span
          data-slot="tree-view-spacer"
          aria-hidden="true"
          className="size-6 shrink-0"
        />
      )}
      {selectionMode === "multiple" && (
        <TreeViewCheck
          node={node}
          unavailable={unavailable}
          mixed={mixed}
          isChecked={isChecked}
          model={model}
        />
      )}
      <span
        data-slot="tree-view-icon"
        aria-hidden="true"
        className="flex size-6 items-center justify-center text-muted-foreground [&>svg]:size-4"
      >
        {node.icon ?? <Icon className="size-4" />}
      </span>
      <span data-slot="tree-view-label" className="min-w-0 wrap-break-word">
        {node.name}
        {node.disabledReason && (
          <span className="block text-xs font-normal text-muted-foreground">
            {node.disabledReason}
          </span>
        )}
      </span>
    </div>
  );
}

function TreeViewCheck({
  node,
  unavailable,
  mixed,
  isChecked,
  model: { readOnly, focus, select },
}: {
  node: TreeNode;
  unavailable: boolean | undefined;
  mixed: boolean;
  isChecked: boolean;
  model: TreeViewModel;
}) {
  const checkIcon = isChecked ? <IconCheck className="size-3" /> : null;

  return (
    <button
      type="button"
      tabIndex={-1}
      aria-label={`Select ${node.name}`}
      disabled={unavailable || readOnly}
      onClick={(event) => {
        event.stopPropagation();
        focus(node.id);
        select(node);
      }}
      data-slot="tree-view-check"
      aria-pressed={mixed ? "mixed" : isChecked}
      className={cn(
        "relative flex size-4 items-center justify-center justify-self-center rounded-sm border border-muted-foreground after:absolute after:-inset-1 after:content-['']",
        {
          "border-primary bg-primary text-primary-foreground":
            isChecked || mixed,
        },
      )}
    >
      {mixed ? <IconMinus className="size-3" /> : checkIcon}
    </button>
  );
}

function treeViewNodeState(
  node: TreeNode,
  {
    childrenOf,
    query,
    expanded,
    selectionMode,
    checked,
    selected,
    partial,
    disabled,
  }: TreeViewModel,
) {
  const children = childrenOf(node);
  const branch = children.length > 0;
  const open = branch && (Boolean(query) || expanded.has(node.id));
  const isMulti = selectionMode === "multiple";
  const isChecked = isMulti ? checked(node) : selected.has(node.id);
  const mixed = isMulti && !isChecked && partial(node);
  const unavailable = disabled || node.disabled;
  const multiAriaChecked = mixed ? ("mixed" as const) : isChecked;
  const ariaChecked = isMulti ? multiAriaChecked : undefined;

  return {
    children,
    branch,
    open,
    isChecked,
    mixed,
    unavailable,
    ariaChecked,
  };
}

function treeViewNodeEvents(
  node: TreeNode,
  model: TreeViewModel,
  branch: boolean,
  open: boolean,
) {
  const {
    setActive,
    setKeyboardDisclosure,
    focus,
    changeExpansion,
    selectionMode,
    select,
  } = model;

  return {
    onFocus: (event: React.FocusEvent<HTMLDivElement>) => {
      if (event.target === event.currentTarget) setActive(node.id);
    },
    onKeyDown: (event: React.KeyboardEvent<HTMLDivElement>) => {
      setKeyboardDisclosure(true);
      treeViewKeydown(event, node, model);
    },
    onClick: (event: React.MouseEvent<HTMLDivElement>) => {
      event.stopPropagation();
      setKeyboardDisclosure(false);
      focus(node.id);

      if (branch) changeExpansion(node.id, !open);

      if (!branch || selectionMode === "single") select(node);
    },
  };
}
