"use client";

import * as React from "react";
import { isFunctionProp, withOccurrenceKeys } from "@/lib/component-utils";
import { mergeProps } from "@base-ui/react/merge-props";
import { Collapsible as CollapsiblePrimitive } from "@base-ui/react/collapsible";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  defaultDropAnimationSideEffects,
  closestCenter,
  pointerWithin,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  IconCalendarDue,
  IconChecklist,
  IconChevronDown,
  IconMessageCircle,
  IconPaperclip,
  IconPlus,
} from "@tabler/icons-react";
import { cva, type VariantProps } from "class-variance-authority";

import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { KiraSelect } from "@/components/ui/select";
import { cn } from "cn";

interface KanbanCardData {
  id: string;
  title: string;
  description?: string;
  priority?: "low" | "medium" | "high" | "critical";
  assignee?: { id: string; name: string; avatar?: string };
  tags?: string[];
  dueDate?: string;
  attachments?: number;
  comments?: number;
  checklist?: { completed: number; total: number };
  cover?: string;
  blockedReason?: string;
}

interface KanbanColumnData {
  id: string;
  title: string;
  cards: KanbanCardData[];
  color?: string;
  limit?: number;
  collapsed?: boolean;
}

interface KanbanMoveDetails {
  card: KanbanCardData;
  sourceColumn: KanbanColumnData;
  targetColumn: KanbanColumnData;
  targetIndex: number;
}

const kanbanVariants = cva(
  "flex min-w-0 max-w-full items-start overflow-x-auto pb-4",
  {
    variants: {
      variant: { default: "gap-4", compact: "gap-2", minimal: "gap-3" },
    },
    defaultVariants: { variant: "default" },
  },
);

const kanbanColumnVariants = cva(
  "flex min-h-0 shrink-0 flex-col rounded-xl border border-border/50 bg-muted/35 p-2.5",
  {
    variants: {
      size: { sm: "w-64", default: "w-80", lg: "w-96", auto: "w-80 grow" },
    },
    defaultVariants: { size: "default" },
  },
);

const kanbanCardVariants = cva(
  "relative min-w-0 rounded-lg border bg-card p-3 text-card-foreground shadow-sm",
  {
    variants: {
      priority: {
        low: "border-s-2 border-s-border",
        medium: "border-s-2 border-s-primary/50",
        high: "border-s-2 border-s-primary",
        critical: "border-s-2 border-s-destructive",
      },
    },
  },
);

interface KanbanProps
  extends React.ComponentProps<"div">, VariantProps<typeof kanbanVariants> {
  /** Controlled board. Use defaultColumns for local state. IDs must be unique. */
  columns?: KanbanColumnData[];
  defaultColumns?: KanbanColumnData[];
  onColumnsChange?: (columns: KanbanColumnData[]) => void;
  columnSize?: "sm" | "default" | "lg" | "auto";
  enableKeyboard?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  disabledReason?: string;
  wipMode?: "warn" | "enforce";
  /** Return a visible reason to reject a move. */
  canMove?: (details: KanbanMoveDetails) => string | undefined;
  onCardMove?: (details: KanbanMoveDetails) => void;
  cardFilter?: (card: KanbanCardData) => boolean;
  onCardClick?: (card: KanbanCardData, columnId: string) => void;
  onCardAdd?: (columnId: string) => void;
  announcements?: {
    onDragStart?: (card: KanbanCardData) => string;
    onDragOver?: (card: KanbanCardData, column: KanbanColumnData) => string;
    onDrop?: (card: KanbanCardData, column: KanbanColumnData) => string;
    onCancel?: () => string;
  };
}

interface KanbanContextValue {
  columns: KanbanColumnData[];
  setColumns: React.Dispatch<React.SetStateAction<KanbanColumnData[]>>;
  variant: "default" | "compact" | "minimal";
  columnSize: "sm" | "default" | "lg" | "auto";
  disabled: boolean;
  readOnly: boolean;
  enableKeyboard: boolean;
  keyboardDragging: boolean;
  cardFilter?: KanbanProps["cardFilter"];
  getMoveReason: (details: KanbanMoveDetails) => string | undefined;
  announce: (message: string) => void;
  addCard: (columnId: string, card: KanbanCardData) => void;
  removeCard: (columnId: string, cardId: string) => void;
  moveCard: (
    cardId: string,
    sourceColumnId: string,
    targetColumnId: string,
    targetIndex?: number,
  ) => boolean;
  addColumn: (column: KanbanColumnData) => void;
  removeColumn: (columnId: string) => void;
  openMove: (cardId: string, trigger: HTMLElement) => void;
  onCardClick?: KanbanProps["onCardClick"];
  onCardAdd?: KanbanProps["onCardAdd"];
}

const KanbanContext = React.createContext<KanbanContextValue | null>(null);

function useKanban() {
  const context = React.useContext(KanbanContext);

  if (!context) throw new Error("useKanban must be used within Kanban");

  return context;
}

function assignRef<T>(ref: React.Ref<T> | undefined, node: T | null) {
  if (isFunctionProp(ref)) return ref(node);

  if (ref) ref.current = node;
}

function resolveColumnLimit(limit: number | undefined) {
  return limit !== undefined && Number.isFinite(limit)
    ? Math.max(0, Math.floor(limit))
    : undefined;
}

function findCard(columns: KanbanColumnData[], id: string) {
  for (const column of columns) {
    const index = column.cards.findIndex((card) => card.id === id);

    if (index !== -1) return { card: column.cards[index], column, index };
  }

  return null;
}

function validColumns(columns: KanbanColumnData[]) {
  const columnIds = new Set<string>();
  const cardIds = new Set<string>();

  for (const column of columns) {
    if (!column.id || columnIds.has(column.id)) return false;
    columnIds.add(column.id);

    for (const card of column.cards) {
      if (!card.id || cardIds.has(card.id)) return false;
      cardIds.add(card.id);
    }
  }

  return true;
}

const boardCollision: CollisionDetection = (args) => {
  const hits = pointerWithin(args);
  const cards = hits.filter((hit) => String(hit.id).startsWith("kanban-card:"));

  if (cards.length) return cards;

  return hits.length ? hits : closestCenter(args);
};

function resolveKanbanMove(
  current: KanbanColumnData[],
  cardId: string,
  sourceId: string,
  targetId: string,
  targetIndex: number | undefined,
) {
  const source = findCard(current, cardId);
  const target = current.find((column) => column.id === targetId);

  if (!source || source.column.id !== sourceId || !target) return null;
  const remaining = target.cards.filter((card) => card.id !== cardId);

  const index = Math.max(
    0,
    Math.min(
      remaining.length,
      targetIndex !== undefined && Number.isFinite(targetIndex)
        ? Math.trunc(targetIndex)
        : remaining.length,
    ),
  );

  return {
    current,
    source,
    target,
    remaining,
    index,
    details: {
      card: source.card,
      sourceColumn: source.column,
      targetColumn: target,
      targetIndex: index,
    },
  };
}

function applyCardMove(
  columns: KanbanColumnData[],
  cardId: string,
  sourceId: string,
  targetId: string,
  cards: KanbanCardData[],
) {
  return columns.map((column) => {
    if (column.id === targetId) return { ...column, cards };

    if (column.id === sourceId)
      return {
        ...column,
        cards: column.cards.filter((card) => card.id !== cardId),
      };

    return column;
  });
}

function formatMoveAnnouncement(
  announcements: KanbanProps["announcements"],
  card: KanbanCardData,
  target: KanbanColumnData,
  index: number,
) {
  return (
    announcements?.onDrop?.(card, target) ??
    `Moved ${card.title || "Untitled card"} to ${target.title}, position ${index + 1}.`
  );
}

function resolveKanbanDrop(
  columns: KanbanColumnData[],
  active: DragEndEvent["active"],
  over: NonNullable<DragEndEvent["over"]>,
): Parameters<KanbanContextValue["moveCard"]> | null {
  const cardId: string | undefined = active.data.current?.cardId;
  const targetId: string | undefined = over.data.current?.columnId;

  if (!cardId || !targetId) return null;
  const source = findCard(columns, cardId);

  if (!source) return null;
  const targetCardId: string | undefined = over.data.current?.cardId;
  const target = columns.find((column) => column.id === targetId);

  const index = targetCardId
    ? target?.cards.findIndex((card) => card.id === targetCardId)
    : undefined;

  return [cardId, source.column.id, targetId, index];
}

function useKanbanColumns({
  controlledColumns,
  defaultColumns,
  disabled,
  readOnly,
  wipMode,
  canMove,
  onColumnsChange,
  announce,
}: {
  controlledColumns: KanbanProps["columns"];
  defaultColumns: KanbanColumnData[];
  disabled: boolean;
  readOnly: boolean;
  wipMode: "warn" | "enforce";
  canMove?: KanbanProps["canMove"];
  onColumnsChange?: KanbanProps["onColumnsChange"];
  announce: (text: string) => void;
}) {
  const [localColumns, setLocalColumns] = React.useState(defaultColumns);
  const columns = controlledColumns ?? localColumns;
  const columnsRef = React.useRef(columns);
  const controlledRef = React.useRef(controlledColumns);

  React.useLayoutEffect(() => {
    columnsRef.current = columns;
    controlledRef.current = controlledColumns;
  });

  if (!validColumns(columns))
    throw new Error(
      "Kanban requires non-empty, unique column IDs and globally unique card IDs",
    );

  const getMoveReason = (details: KanbanMoveDetails) => {
    const limit = resolveColumnLimit(details.targetColumn.limit);

    if (
      wipMode === "enforce" &&
      details.sourceColumn.id !== details.targetColumn.id &&
      limit !== undefined &&
      details.targetColumn.cards.length >= limit
    )
      return (
        details.targetColumn.title + " is at capacity. Move a card out first."
      );

    return canMove?.(details);
  };

  const setColumns: KanbanContextValue["setColumns"] = (update) => {
    if (disabled || readOnly) return;
    const current = columnsRef.current;
    const next = isFunctionProp(update) ? update(current) : update;

    if (next === current) return;

    if (!validColumns(next)) {
      announce("The board update contains duplicate or missing IDs.");

      return;
    }

    columnsRef.current = next;

    if (controlledColumns === undefined) setLocalColumns(next);
    else
      queueMicrotask(() => {
        if (controlledRef.current !== undefined)
          columnsRef.current = controlledRef.current;
      });
    onColumnsChange?.(next);
  };

  return { columns, columnsRef, setColumns, getMoveReason };
}

interface KanbanActionOptions {
  columnsRef: React.RefObject<KanbanColumnData[]>;
  disabled: boolean;
  readOnly: boolean;
  wipMode: "warn" | "enforce";
  announcements?: KanbanProps["announcements"];
  announce: (text: string) => void;
  getMoveReason: (details: KanbanMoveDetails) => string | undefined;
  setColumns: KanbanContextValue["setColumns"];
  onCardMove?: KanbanProps["onCardMove"];
}

function createKanbanMove({
  columnsRef,
  disabled,
  readOnly,
  announcements,
  announce,
  getMoveReason,
  setColumns,
  onCardMove,
}: KanbanActionOptions): KanbanContextValue["moveCard"] {
  return (cardId, sourceId, targetId, targetIndex) => {
    if (disabled || readOnly) return false;

    const move = resolveKanbanMove(
      columnsRef.current,
      cardId,
      sourceId,
      targetId,
      targetIndex,
    );

    if (!move) return false;
    const reason = getMoveReason(move.details);

    if (reason) {
      announce(reason);

      return false;
    }

    if (sourceId === targetId && move.source.index === move.index) return true;

    const cards = [
      ...move.remaining.slice(0, move.index),
      move.source.card,
      ...move.remaining.slice(move.index),
    ];

    setColumns(applyCardMove(move.current, cardId, sourceId, targetId, cards));
    onCardMove?.(move.details);
    announce(
      formatMoveAnnouncement(
        announcements,
        move.source.card,
        move.target,
        move.index,
      ),
    );

    return true;
  };
}

function useKanbanActions(options: KanbanActionOptions) {
  const { columnsRef, wipMode, announce, setColumns } = options;
  const moveCard = createKanbanMove(options);

  const addCard: KanbanContextValue["addCard"] = (id, card) => {
    const target = columnsRef.current.find((column) => column.id === id);

    if (!target) return;
    const limit = resolveColumnLimit(target.limit);

    if (
      wipMode === "enforce" &&
      limit !== undefined &&
      target.cards.length >= limit
    ) {
      announce(target.title + " is at capacity. Move a card out first.");

      return;
    }

    setColumns((current) =>
      current.map((column) =>
        column.id === id
          ? { ...column, cards: [...column.cards, card] }
          : column,
      ),
    );
  };

  const removeCard: KanbanContextValue["removeCard"] = (id, cardId) =>
    setColumns((current) =>
      current.map((column) =>
        column.id === id
          ? {
              ...column,
              cards: column.cards.filter((card) => card.id !== cardId),
            }
          : column,
      ),
    );

  const addColumn: KanbanContextValue["addColumn"] = (column) =>
    setColumns((current) => [...current, column]);

  const removeColumn: KanbanContextValue["removeColumn"] = (id) =>
    setColumns((current) => current.filter((column) => column.id !== id));

  return { moveCard, addCard, removeCard, addColumn, removeColumn };
}

function useKanbanBoard({
  columns: controlledColumns,
  defaultColumns = [],
  onColumnsChange,
  variant = "default",
  columnSize = "default",
  enableKeyboard = true,
  disabled = false,
  readOnly = false,
  wipMode = "warn",
  canMove,
  onCardMove,
  cardFilter,
  onCardClick,
  onCardAdd,
  announcements,
}: KanbanProps) {
  const [message, setMessage] = React.useState({ text: "", sequence: 0 });

  const [move, setMove] = React.useState<{
    cardId: string;
    trigger: HTMLElement;
  } | null>(null);

  const [moveOpen, setMoveOpen] = React.useState(false);
  const [keyboardDragging, setKeyboardDragging] = React.useState(false);

  const announce = (text: string) =>
    setMessage((previous) => ({ text, sequence: previous.sequence + 1 }));

  const { columns, columnsRef, setColumns, getMoveReason } = useKanbanColumns({
    controlledColumns,
    defaultColumns,
    disabled,
    readOnly,
    wipMode,
    canMove,
    onColumnsChange,
    announce,
  });

  const actions = useKanbanActions({
    columnsRef,
    disabled,
    readOnly,
    wipMode,
    announcements,
    announce,
    getMoveReason,
    setColumns,
    onCardMove,
  });

  const context: KanbanContextValue = {
    columns,
    setColumns,
    variant: variant ?? "default",
    columnSize,
    disabled,
    readOnly,
    enableKeyboard,
    keyboardDragging,
    cardFilter,
    getMoveReason,
    announce,
    ...actions,
    openMove: (cardId, trigger) => {
      if (!disabled && !readOnly) {
        setMove({ cardId, trigger });
        setMoveOpen(true);
      }
    },
    onCardClick,
    onCardAdd,
  };

  return {
    context,
    message,
    move,
    moving: move ? findCard(columns, move.cardId) : null,
    moveOpen,
    setMoveOpen,
    setKeyboardDragging,
  };
}

function Kanban(input: KanbanProps) {
  const {
    columns: _columns,
    defaultColumns: _defaultColumns,
    onColumnsChange: _onColumnsChange,
    variant = "default",
    columnSize: _columnSize,
    enableKeyboard: _enableKeyboard,
    disabled = false,
    readOnly = false,
    disabledReason,
    wipMode: _wipMode,
    canMove: _canMove,
    onCardMove: _onCardMove,
    cardFilter: _cardFilter,
    onCardClick: _onCardClick,
    onCardAdd: _onCardAdd,
    announcements,
    children,
    className,
    ref,
    ...props
  } = input;

  const boardRef = React.useRef<HTMLDivElement>(null);
  const reasonId = React.useId();

  const {
    context,
    message,
    move,
    moving,
    moveOpen,
    setMoveOpen,
    setKeyboardDragging,
  } = useKanbanBoard(input);

  return (
    <KanbanContext.Provider value={context}>
      <KanbanBoardDnd
        announcements={announcements}
        setKeyboardDragging={setKeyboardDragging}
      >
        <KanbanBoardViewport
          props={props}
          ref={ref}
          boardRef={boardRef}
          disabledReason={disabledReason}
          reasonId={reasonId}
          className={className}
          variant={variant}
        >
          {children}
        </KanbanBoardViewport>
      </KanbanBoardDnd>
      {disabledReason && (
        <p
          id={reasonId}
          data-slot="kanban-disabled-reason"
          className="text-sm text-muted-foreground"
        >
          {disabledReason}
        </p>
      )}
      <div
        data-slot="kanban-status"
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- This existing live region preserves its block layout and div ref contract; output introduces form-associated semantics.
        role="status"
        aria-atomic="true"
        className="sr-only"
      >
        <span key={message.sequence}>{message.text}</span>
      </div>
      <KanbanMoveDialog
        open={moveOpen && !!moving && !disabled && !readOnly}
        onOpenChange={setMoveOpen}
        move={move}
        moving={moving}
        boardRef={boardRef}
      />
    </KanbanContext.Provider>
  );
}

function useKanbanSensors(enableKeyboard: boolean) {
  const keyboard = useSensor(KeyboardSensor, {
    coordinateGetter: sortableKeyboardCoordinates,
  });

  return useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 200, tolerance: 6 },
    }),
    enableKeyboard ? keyboard : undefined,
  );
}

function handleKanbanDragStart({
  event,
  columns,
  announcements,
  announce,
  setKeyboardDragging,
  setActiveCardId,
}: {
  event: DragStartEvent;
  columns: KanbanColumnData[];
  announcements?: KanbanProps["announcements"];
  announce: (text: string) => void;
  setKeyboardDragging: React.Dispatch<React.SetStateAction<boolean>>;
  setActiveCardId: React.Dispatch<React.SetStateAction<string | null>>;
}) {
  const id: string | undefined = event.active.data.current?.cardId;
  const found = id ? findCard(columns, id) : null;

  if (!found) return;
  setKeyboardDragging(event.activatorEvent instanceof KeyboardEvent);
  setActiveCardId(found.card.id);
  announce(
    announcements?.onDragStart?.(found.card) ??
      "Picked up " +
        found.card.title +
        ". Use arrows to move, Space to drop, Escape to cancel.",
  );
}

function handleKanbanDragOver({
  event,
  columns,
  active,
  announcements,
  announce,
}: {
  event: DragOverEvent;
  columns: KanbanColumnData[];
  active: ReturnType<typeof findCard>;
  announcements?: KanbanProps["announcements"];
  announce: (text: string) => void;
}) {
  const column = columns.find(
    (item) => item.id === event.over?.data.current?.columnId,
  );

  if (active && column && announcements?.onDragOver)
    announce(announcements.onDragOver(active.card, column));
}

function KanbanBoardColumns({
  columns,
  children,
}: {
  columns: KanbanColumnData[];
  children?: React.ReactNode;
}) {
  return (
    <>
      {children ??
        columns.map((column) => (
          <KanbanColumn
            key={column.id}
            id={column.id}
            title={column.title}
            data={column}
          />
        ))}
      {!children && columns.length === 0 && (
        <p
          data-slot="kanban-empty"
          className="p-4 text-sm text-muted-foreground"
        >
          No columns yet. Add a column to start planning.
        </p>
      )}
    </>
  );
}

function KanbanBoardViewport({
  props,
  ref,
  boardRef,
  disabledReason,
  reasonId,
  className,
  variant,
  children,
}: {
  props: React.ComponentProps<"div">;
  ref?: React.Ref<HTMLDivElement>;
  boardRef: React.RefObject<HTMLDivElement | null>;
  disabledReason?: string;
  reasonId: string;
  className?: string;
  variant: KanbanProps["variant"];
  children?: React.ReactNode;
}) {
  const { columns, disabled, readOnly } = useKanban();

  return (
    <div
      {...props}
      ref={(node) => {
        boardRef.current = node;

        return assignRef(ref, node);
      }}
      tabIndex={props.tabIndex ?? -1}
      data-slot="kanban"
      role={props.role ?? "region"}
      aria-label={props["aria-label"] ?? "Kanban board"}
      aria-describedby={
        [props["aria-describedby"], disabledReason ? reasonId : ""]
          .filter(Boolean)
          .join(" ") || undefined
      }
      data-disabled={disabled || undefined}
      data-readonly={readOnly || undefined}
      className={cn(
        kanbanVariants({ variant }),
        disabled && "opacity-50",
        className,
      )}
    >
      <KanbanBoardColumns columns={columns}>{children}</KanbanBoardColumns>
    </div>
  );
}

function KanbanDragOverlay({
  active,
  reduced,
}: {
  active: ReturnType<typeof findCard>;
  reduced: boolean;
}) {
  const { disabled, readOnly, keyboardDragging } = useKanban();
  const instant = reduced || keyboardDragging;

  return (
    <DragOverlay
      transition={instant ? "none" : undefined}
      dropAnimation={
        instant
          ? null
          : {
              duration: 200,
              easing: "cubic-bezier(0.23, 1, 0.32, 1)",
              sideEffects: defaultDropAnimationSideEffects({
                styles: { active: { opacity: "0" } },
              }),
            }
      }
    >
      {active && !disabled && !readOnly && (
        <div
          data-slot="kanban-drag-overlay"
          className={cn(
            kanbanCardVariants({ priority: active.card.priority }),
            "pointer-events-none w-full shadow-lg ring-1 ring-primary/20",
          )}
          aria-hidden="true"
        >
          <KanbanCardContent
            card={active.card}
            moveAction={
              <span className="inline-flex h-8 shrink-0 items-center px-2 text-xs font-medium text-muted-foreground">
                Move card
              </span>
            }
          />
        </div>
      )}
    </DragOverlay>
  );
}

function KanbanBoardDnd({
  announcements,
  setKeyboardDragging,
  children,
}: {
  announcements?: KanbanProps["announcements"];
  setKeyboardDragging: React.Dispatch<React.SetStateAction<boolean>>;
  children: React.ReactNode;
}) {
  const { columns, enableKeyboard, disabled, readOnly, announce, moveCard } =
    useKanban();

  const [activeCardId, setActiveCardId] = React.useState<string | null>(null);
  const reduced = useReducedMotion();
  const sensors = useKanbanSensors(enableKeyboard);
  const active = activeCardId ? findCard(columns, activeCardId) : null;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={boardCollision}
      accessibility={{
        announcements: {
          onDragStart: () => "",
          onDragOver: () => "",
          onDragEnd: () => "",
          onDragCancel: () => "",
        },
      }}
      onDragStart={(event) =>
        handleKanbanDragStart({
          event,
          columns,
          announcements,
          announce,
          setKeyboardDragging,
          setActiveCardId,
        })
      }
      onDragOver={(event) =>
        handleKanbanDragOver({
          event,
          columns,
          active,
          announcements,
          announce,
        })
      }
      onDragEnd={({ active: drag, over }) => {
        setActiveCardId(null);

        if (!over || drag.id === over.id || disabled || readOnly) return;
        const destination = resolveKanbanDrop(columns, drag, over);

        if (destination) moveCard(...destination);
      }}
      onDragCancel={() => {
        setActiveCardId(null);
        announce(
          announcements?.onCancel?.() ?? "Move cancelled; board unchanged.",
        );
      }}
    >
      {children}
      <KanbanDragOverlay active={active} reduced={reduced} />
    </DndContext>
  );
}

function KanbanMoveDialog({
  open,
  onOpenChange,
  move,
  moving,
  boardRef,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  move: { cardId: string; trigger: HTMLElement } | null;
  moving: ReturnType<typeof findCard>;
  boardRef: React.RefObject<HTMLDivElement | null>;
}) {
  const { columns, moveCard } = useKanban();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        data-slot="kanban-move-dialog"
        finalFocus={() => {
          if (move?.trigger.isConnected && !move.trigger.closest("[hidden]"))
            return move.trigger;

          const button = move
            ? boardRef.current?.querySelector<HTMLButtonElement>(
                '[data-card-id="' +
                  globalThis.CSS.escape(move.cardId) +
                  '"] [data-slot="kanban-card-move"]',
              )
            : null;

          return button && !button.closest("[hidden]")
            ? button
            : boardRef.current;
        }}
      >
        {moving && (
          <KanbanMoveForm
            key={moving.card.id}
            card={moving.card}
            source={moving.column}
            columns={columns}
            onMove={moveCard}
            onClose={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

interface KanbanMoveFormProps {
  card: KanbanCardData;
  source: KanbanColumnData;
  columns: KanbanColumnData[];
  onMove: KanbanContextValue["moveCard"];
  onClose: () => void;
}

function KanbanMoveFields({
  columns,
  targetId,
  position,
  count,
  onTargetChange,
  onPositionChange,
}: {
  columns: KanbanColumnData[];
  targetId: string;
  position: string;
  count: number;
  onTargetChange: (value: string) => void;
  onPositionChange: (value: string) => void;
}) {
  const columnId = React.useId();
  const positionId = React.useId();

  return (
    <>
      <div data-slot="kanban-move-destination" className="space-y-2">
        <label htmlFor={columnId} className="text-sm font-medium">
          Destination column
        </label>
        <KiraSelect
          id={columnId}
          value={targetId}
          onChange={(value) => onTargetChange(String(value))}
          options={columns.map((column) => ({
            value: column.id,
            label: column.title,
          }))}
        />
      </div>
      <div data-slot="kanban-move-position" className="space-y-2">
        <label htmlFor={positionId} className="text-sm font-medium">
          Position
        </label>
        <KiraSelect
          id={positionId}
          value={String(Math.min(Number(position), count))}
          onChange={(value) => onPositionChange(String(value))}
          options={Array.from({ length: count + 1 }, (_, index) => ({
            value: String(index),
            label: "Position " + (index + 1),
          }))}
        />
      </div>
    </>
  );
}

function KanbanMoveForm({
  card,
  source,
  columns,
  onMove,
  onClose,
}: KanbanMoveFormProps) {
  const { getMoveReason } = useKanban();
  const [targetId, setTargetId] = React.useState(source.id);

  const [position, setPosition] = React.useState(
    String(source.cards.findIndex((item) => item.id === card.id)),
  );

  const reasonId = React.useId();
  const target = columns.find((column) => column.id === targetId);
  const count = target?.cards.filter((item) => item.id !== card.id).length ?? 0;

  const reason = target
    ? getMoveReason({
        card,
        sourceColumn: source,
        targetColumn: target,
        targetIndex: Math.min(Number(position), count),
      })
    : "Choose an available destination.";

  return (
    <form
      data-slot="kanban-move-form"
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();

        if (
          onMove(
            card.id,
            source.id,
            targetId,
            Math.min(Number(position), count),
          )
        )
          onClose();
      }}
    >
      <DialogHeader>
        <DialogTitle>Move card</DialogTitle>
        <DialogDescription>{card.title || "Untitled card"}</DialogDescription>
      </DialogHeader>
      <KanbanMoveFields
        columns={columns}
        targetId={targetId}
        position={position}
        count={count}
        onTargetChange={(value) => {
          setTargetId(value);
          setPosition("0");
        }}
        onPositionChange={setPosition}
      />
      {reason && (
        <p
          id={reasonId}
          data-slot="kanban-move-reason"
          className="text-sm text-destructive"
        >
          {reason}
        </p>
      )}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={!target || !!reason}
          aria-describedby={reason ? reasonId : undefined}
        >
          Move card
        </Button>
      </DialogFooter>
    </form>
  );
}

interface KanbanColumnProps extends Omit<React.ComponentProps<"div">, "title"> {
  id: string;
  title: string;
  data?: KanbanColumnData;
  color?: string;
  limit?: number;
  collapsed?: boolean;
  onCollapsedChange?: (collapsed: boolean) => void;
}

function useKanbanColumnCollapse(
  column: KanbanColumnData | undefined,
  collapsed: boolean | undefined,
) {
  const [localCollapsed, setLocalCollapsed] = React.useState(
    column?.collapsed ?? false,
  );

  const [previousDataCollapsed, setPreviousDataCollapsed] = React.useState(
    column?.collapsed,
  );

  const [disclosureMotion, setDisclosureMotion] = React.useState(true);

  if (column?.collapsed !== previousDataCollapsed) {
    setPreviousDataCollapsed(column?.collapsed);
    setLocalCollapsed(column?.collapsed ?? false);
  }

  return {
    isCollapsed: collapsed ?? localCollapsed,
    setLocalCollapsed,
    disclosureMotion,
    setDisclosureMotion,
  };
}

function countVisibleCards(
  column: KanbanColumnData | undefined,
  cardFilter: KanbanContextValue["cardFilter"],
  fallback: number,
) {
  return (
    column?.cards.filter((card) => !cardFilter || cardFilter(card)).length ??
    fallback
  );
}

function useKanbanColumnState({
  id,
  data,
  limit,
  collapsed,
  onCollapsedChange,
  children,
}: {
  id: string;
  data?: KanbanColumnData;
  limit?: number;
  collapsed?: boolean;
  onCollapsedChange?: (collapsed: boolean) => void;
  children?: React.ReactNode;
}) {
  const context = useKanban();
  const column = data ?? context.columns.find((item) => item.id === id);

  const {
    isCollapsed,
    setLocalCollapsed,
    disclosureMotion,
    setDisclosureMotion,
  } = useKanbanColumnCollapse(column, collapsed);

  const { setNodeRef, isOver } = useDroppable({
    id: "kanban-column:" + id,
    data: { columnId: id },
    disabled: context.disabled || context.readOnly || isCollapsed,
  });

  const reduced = useReducedMotion();
  const count = column?.cards.length ?? React.Children.count(children);
  const visibleCount = countVisibleCards(column, context.cardFilter, count);
  const maximum = limit ?? column?.limit;
  const resolvedLimit = resolveColumnLimit(maximum);
  const overLimit = resolvedLimit !== undefined && count > resolvedLimit;

  const onOpenChange = (open: boolean) => {
    const next = !open;
    setLocalCollapsed(next);
    onCollapsedChange?.(next);

    if (collapsed === undefined && column?.collapsed !== undefined)
      context.setColumns((current) =>
        current.map((item) =>
          item.id === id ? { ...item, collapsed: next } : item,
        ),
      );
  };

  return {
    context,
    column,
    isCollapsed,
    onOpenChange,
    setDisclosureMotion,
    setNodeRef,
    isOver,
    animated: !reduced && disclosureMotion,
    count,
    visibleCount,
    maximum,
    resolvedLimit,
    overLimit,
  };
}

function KanbanColumn({
  id,
  title,
  data,
  color,
  limit,
  collapsed,
  onCollapsedChange,
  children,
  className,
  ref,
  ...props
}: KanbanColumnProps) {
  const col = useKanbanColumnState({
    id,
    data,
    limit,
    collapsed,
    onCollapsedChange,
    children,
  });

  const bodyId = React.useId();

  return (
    <CollapsiblePrimitive.Root
      {...props}
      open={!col.isCollapsed}
      onOpenChange={col.onOpenChange}
      ref={(node) => {
        col.setNodeRef(node);

        return assignRef(ref, node);
      }}
      data-slot="kanban-column"
      data-column-id={id}
      data-over-limit={col.overLimit || undefined}
      role={props.role ?? "group"}
      aria-label={props["aria-label"] ?? title + ", " + col.count + " cards"}
      className={cn(
        kanbanColumnVariants({ size: col.context.columnSize }),
        col.isOver && "ring-2 ring-primary",
        className,
      )}
    >
      <KanbanColumnHeader
        isCollapsed={col.isCollapsed}
        title={title}
        bodyId={bodyId}
        setDisclosureMotion={col.setDisclosureMotion}
        animated={col.animated}
        dotColor={color ?? col.column?.color}
        overLimit={col.overLimit}
        count={col.count}
        maximum={col.maximum}
      />
      {col.overLimit && col.resolvedLimit !== undefined && (
        <p
          data-slot="kanban-column-limit"
          className="mb-2 text-xs text-destructive"
        >
          Over capacity by {col.count - col.resolvedLimit}. Move work out before
          adding more.
        </p>
      )}
      <KanbanColumnBody
        bodyId={bodyId}
        animated={col.animated}
        column={col.column}
        title={title}
        id={id}
        visibleCount={col.visibleCount}
        count={col.count}
      >
        {children}
      </KanbanColumnBody>
    </CollapsiblePrimitive.Root>
  );
}

interface KanbanColumnHeaderProps {
  isCollapsed: boolean;
  title: string;
  bodyId: string;
  setDisclosureMotion: React.Dispatch<React.SetStateAction<boolean>>;
  animated: boolean;
  dotColor?: string;
  overLimit: boolean;
  count: number;
  maximum?: number;
}

function KanbanColumnHeader({
  isCollapsed,
  title,
  bodyId,
  setDisclosureMotion,
  animated,
  dotColor,
  overLimit,
  count,
  maximum,
}: KanbanColumnHeaderProps) {
  return (
    <div
      data-slot="kanban-column-header"
      className="mb-2 flex min-w-0 items-center gap-2"
    >
      <CollapsiblePrimitive.Trigger
        data-slot="kanban-column-toggle"
        render={<Button type="button" variant="ghost" size="icon-sm" />}
        aria-label={(isCollapsed ? "Expand " : "Collapse ") + title}
        aria-controls={bodyId}
        onClick={(event) => setDisclosureMotion(event.detail > 0)}
        className="text-muted-foreground motion-reduce:transition-none"
      >
        <IconChevronDown
          aria-hidden="true"
          className={cn(
            "size-4",
            !isCollapsed && "rotate-180",
            animated && "transition-transform duration-150 ease-out",
          )}
        />
      </CollapsiblePrimitive.Trigger>
      <h3
        data-slot="kanban-column-title"
        className="min-w-0 flex-1 self-center break-words text-sm font-semibold"
      >
        {title || "Untitled column"}
      </h3>
      {dotColor && (
        <span
          data-slot="kanban-column-color"
          aria-hidden="true"
          className="size-2 shrink-0 rounded-full"
          style={{ backgroundColor: dotColor }}
        />
      )}
      <span
        data-slot="kanban-column-count"
        className={cn(
          "shrink-0 rounded-md bg-background/70 px-2 py-1 text-xs tabular-nums",
          overLimit ? "text-destructive" : "text-muted-foreground",
        )}
      >
        {count}
        {maximum !== undefined && " / " + maximum}
      </span>
    </div>
  );
}

interface KanbanColumnBodyProps {
  bodyId: string;
  animated: boolean;
  column: KanbanColumnData | undefined;
  title: string;
  id: string;
  visibleCount: number;
  count: number;
  children?: React.ReactNode;
}

function KanbanColumnBody({
  bodyId,
  animated,
  column,
  title,
  id,
  visibleCount,
  count,
  children,
}: KanbanColumnBodyProps) {
  const { disabled, readOnly, onCardAdd } = useKanban();

  return (
    <CollapsiblePrimitive.Panel
      id={bodyId}
      data-slot="kanban-column-body"
      keepMounted
      className={cn(
        "overflow-hidden",
        animated &&
          // kira-kit-ignore layout-transitions: Base UI collapsible panel height var is the standard expand/collapse animation
          "h-(--collapsible-panel-height) transition-[height,opacity] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] data-starting-style:h-0 data-starting-style:opacity-0 data-ending-style:h-0 data-ending-style:opacity-0",
      )}
    >
      <div data-slot="kanban-column-content" className="min-h-24 space-y-2">
        <SortableContext
          items={column?.cards.map((card) => "kanban-card:" + card.id) ?? []}
          strategy={verticalListSortingStrategy}
        >
          <div
            data-slot="kanban-column-list"
            // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- This list uses div roots for virtualization, positioning, or compound layout; ARIA preserves list semantics without changing item DOM contracts.
            role="list"
            aria-label={title + " cards"}
            className="max-h-128 space-y-2 overflow-y-auto p-1"
          >
            {children ??
              column?.cards.map((card) => (
                <KanbanCard
                  key={card.id}
                  id={card.id}
                  columnId={id}
                  data={card}
                />
              ))}
          </div>
        </SortableContext>
        {visibleCount === 0 && (
          <p
            data-slot="kanban-column-empty"
            className="rounded-md border border-dashed p-4 text-center text-sm text-muted-foreground"
          >
            {count ? "No matching cards in " : "No cards in "}
            {title}.
          </p>
        )}
        {onCardAdd && !readOnly && (
          <Button
            data-slot="kanban-column-add"
            type="button"
            variant="ghost"
            className="w-full"
            disabled={disabled}
            onClick={() => onCardAdd(id)}
          >
            <IconPlus aria-hidden="true" className="size-4" />
            Add card
          </Button>
        )}
      </div>
    </CollapsiblePrimitive.Panel>
  );
}

interface KanbanCardProps extends React.ComponentProps<"div"> {
  id: string;
  columnId: string;
  data?: KanbanCardData;
  priority?: KanbanCardData["priority"];
}

function isCardDragTarget(event: React.SyntheticEvent<HTMLDivElement>) {
  const target = event.target instanceof Element ? event.target : null;

  if (!target) return false;

  if (
    target.closest(
      'button, a[href], input, textarea, select, summary, [contenteditable]:not([contenteditable="false"]), [role="button"], [role="link"], [role="textbox"], [role="combobox"], [role="slider"], [role="checkbox"], [role="switch"], [data-kanban-no-drag]',
    )
  )
    return false;
  const focusable = target.closest("[tabindex]");

  return !focusable || focusable === event.currentTarget;
}

function KanbanCardLabels({ card }: { card: KanbanCardData }) {
  return (
    // kira-kit-ignore spacing-scale: compact card-metadata tier keeps optical metrics
    <div
      data-slot="kanban-card-labels"
      className="mt-3 flex min-w-0 flex-wrap items-center gap-1.5 text-xs"
    >
      {card.priority && (
        // kira-kit-ignore spacing-scale: compact card-metadata tier keeps optical metrics
        <span
          data-slot="kanban-card-priority"
          className={cn(
            "rounded-md px-1.5 py-0.5 capitalize",
            card.priority === "critical"
              ? "bg-destructive/10 text-destructive"
              : "bg-muted text-muted-foreground",
          )}
        >
          {card.priority} priority
        </span>
      )}
      {withOccurrenceKeys(card.tags ?? [], (tag) => tag).map(
        ({ item: tag, key }) => (
          // kira-kit-ignore spacing-scale: compact card-metadata tier keeps optical metrics
          <span
            data-slot="kanban-card-tag"
            key={key}
            className="max-w-full rounded-md border px-1.5 py-0.5 text-muted-foreground [overflow-wrap:anywhere]"
          >
            {tag}
          </span>
        ),
      )}
    </div>
  );
}

function KanbanCardMetadata({ card }: { card: KanbanCardData }) {
  return (
    // kira-kit-ignore spacing-scale: compact card-metadata tier keeps optical metrics
    <div
      data-slot="kanban-card-metadata"
      className="mt-3 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground"
    >
      {card.dueDate && (
        <span
          data-slot="kanban-card-due"
          className="inline-flex min-w-0 items-center gap-1 [overflow-wrap:anywhere]"
        >
          {/* kira-kit-ignore spacing-scale: 14px icon optically matches sm/compact controls; documented half-step exception */}
          <IconCalendarDue aria-hidden="true" className="size-3.5 shrink-0" />
          <span>
            <span className="sr-only">Due </span>
            {card.dueDate}
          </span>
        </span>
      )}
      {card.checklist && (
        <span
          data-slot="kanban-card-checklist"
          className="inline-flex items-center gap-1 tabular-nums"
        >
          {/* kira-kit-ignore spacing-scale: 14px icon optically matches sm/compact controls; documented half-step exception */}
          <IconChecklist aria-hidden="true" className="size-3.5" />
          {card.checklist.completed}/{card.checklist.total}
          <span className="sr-only"> tasks completed</span>
        </span>
      )}
      {card.comments !== undefined && (
        <span
          data-slot="kanban-card-comments"
          className="inline-flex items-center gap-1 tabular-nums"
        >
          {/* kira-kit-ignore spacing-scale: 14px icon optically matches sm/compact controls; documented half-step exception */}
          <IconMessageCircle aria-hidden="true" className="size-3.5" />
          {card.comments}
          <span className="sr-only"> comments</span>
        </span>
      )}
      {card.attachments !== undefined && (
        <span
          data-slot="kanban-card-attachments"
          className="inline-flex items-center gap-1 tabular-nums"
        >
          {/* kira-kit-ignore spacing-scale: 14px icon optically matches sm/compact controls; documented half-step exception */}
          <IconPaperclip aria-hidden="true" className="size-3.5" />
          {card.attachments}
          <span className="sr-only"> attachments</span>
        </span>
      )}
    </div>
  );
}

function KanbanCardFooter({
  card,
  moveAction,
}: {
  card: KanbanCardData;
  moveAction?: React.ReactNode;
}) {
  return (
    <div
      data-slot="kanban-card-footer"
      className="mt-3 flex min-w-0 flex-wrap items-center justify-between gap-2 border-t pt-2"
    >
      {card.assignee && (
        // kira-kit-ignore spacing-scale: compact card-metadata tier keeps optical metrics
        <span
          data-slot="kanban-card-assignee"
          className="flex min-w-0 flex-1 items-center gap-1.5 text-xs text-muted-foreground"
        >
          <Avatar size="xs">
            <AvatarImage src={card.assignee.avatar} alt="" />
            <AvatarFallback>{card.assignee.name.charAt(0)}</AvatarFallback>
          </Avatar>
          <span className="min-w-0 [overflow-wrap:anywhere]">
            {card.assignee.name}
          </span>
        </span>
      )}
      {moveAction}
    </div>
  );
}

// oxlint-disable-next-line eslint/complexity -- Pure compound JSX view: keeping related labels, controls, and conditional styling together makes the markup easier to review than further fragment extraction.
function KanbanCardContent({
  card,
  children,
  titleAction,
  moveAction,
}: {
  card: KanbanCardData;
  children?: React.ReactNode;
  titleAction?: React.ReactNode;
  moveAction?: React.ReactNode;
}) {
  return (
    <>
      <div
        data-slot="kanban-card-heading"
        className="flex min-w-0 items-start gap-2"
      >
        <div
          data-slot="kanban-card-content"
          className="min-w-0 flex-1 [overflow-wrap:anywhere]"
        >
          {children ?? (
            <>
              {titleAction ?? (
                <p
                  data-slot="kanban-card-title"
                  className="text-sm font-medium leading-5"
                >
                  {card.title || "Untitled card"}
                </p>
              )}
              {card.description && (
                <p
                  data-slot="kanban-card-description"
                  className="mt-1 text-xs leading-5 text-muted-foreground"
                >
                  {card.description}
                </p>
              )}
            </>
          )}
        </div>
      </div>
      {card.cover && (
        <img
          data-slot="kanban-card-cover"
          src={card.cover}
          alt=""
          loading="lazy"
          draggable={false}
          className="mt-3 aspect-video w-full rounded-md object-cover"
        />
      )}
      {card.blockedReason && (
        // kira-kit-ignore spacing-scale: compact card-metadata tier keeps optical metrics
        <p
          data-slot="kanban-card-blocked"
          className="mt-3 rounded-md bg-destructive/10 px-2.5 py-2 text-xs leading-5 text-destructive [overflow-wrap:anywhere]"
        >
          <strong>Blocked: </strong>
          {card.blockedReason}
        </p>
      )}
      {(card.priority || !!card.tags?.length) && (
        <KanbanCardLabels card={card} />
      )}
      {(card.dueDate ||
        card.checklist ||
        card.comments !== undefined ||
        card.attachments !== undefined) && <KanbanCardMetadata card={card} />}
      {(card.assignee || moveAction) && (
        <KanbanCardFooter card={card} moveAction={moveAction} />
      )}
    </>
  );
}

function createCardDragHandlers(
  draggable: boolean,
  keyboardDraggable: boolean,
  listeners: ReturnType<typeof useSortable>["listeners"],
): React.HTMLAttributes<HTMLDivElement> {
  const { onMouseDown, onTouchStart, onKeyDown } = listeners ?? {};

  return {
    onMouseDown: (event) => {
      if (draggable && isCardDragTarget(event)) onMouseDown?.(event);
    },
    onTouchStart: (event) => {
      if (draggable && isCardDragTarget(event)) onTouchStart?.(event);
    },
    onKeyDown: (event) => {
      if (keyboardDraggable && event.target === event.currentTarget)
        onKeyDown?.(event);
    },
  };
}

function getKanbanCardStyle({
  style,
  transform,
  transition,
  reduced,
  keyboardDragging,
}: {
  style: KanbanCardProps["style"];
  transform: ReturnType<typeof useSortable>["transform"];
  transition: string | undefined;
  reduced: boolean;
  keyboardDragging: boolean;
}): React.CSSProperties {
  return {
    ...style,
    transform: CSS.Transform.toString(transform),
    // Sortable's inline transform transition must not suppress hover feedback.
    transition: reduced
      ? "none"
      : [
          !keyboardDragging && transition,
          "translate 150ms ease",
          "opacity 150ms ease",
        ]
          .filter(Boolean)
          .join(", "),
  };
}

function resolveCardData(
  columns: KanbanColumnData[],
  id: string,
  data?: KanbanCardData,
  priority?: KanbanCardData["priority"],
) {
  return (
    data ??
    findCard(columns, id)?.card ?? { id, title: "Untitled card", priority }
  );
}

function getKanbanCardPresentation({
  card,
  priority,
  draggable,
  keyboardDraggable,
  isDragging,
  ariaDescribedBy,
  sortableDescribedBy,
  tabIndex,
  className,
}: {
  card: KanbanCardData;
  priority?: KanbanCardData["priority"];
  draggable: boolean;
  keyboardDraggable: boolean;
  isDragging: boolean;
  ariaDescribedBy?: string;
  sortableDescribedBy?: string;
  tabIndex?: number;
  className?: string;
}) {
  const describedBy = [
    ariaDescribedBy,
    keyboardDraggable ? sortableDescribedBy : undefined,
  ]
    .filter(Boolean)
    .join(" ");

  return {
    resolvedTabIndex: tabIndex ?? (keyboardDraggable ? 0 : undefined),
    describedBy: describedBy || undefined,
    cardClassName: cn(
      kanbanCardVariants({ priority: card.priority ?? priority }),
      "group/kanban-card outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 motion-safe:[@media(hover:hover)_and_(pointer:fine)]:data-interactive:hover:-translate-y-0.5 data-dragging:translate-y-0",
      draggable && "touch-auto cursor-grab select-none active:cursor-grabbing",
      isDragging && "opacity-35",
      className,
    ),
  };
}

function useKanbanCardState({
  id,
  columnId,
  data,
  priority,
  ariaDescribedBy,
  tabIndex,
  style,
  className,
}: {
  id: string;
  columnId: string;
  data?: KanbanCardData;
  priority?: KanbanCardData["priority"];
  ariaDescribedBy?: string;
  tabIndex?: number;
  style?: KanbanCardProps["style"];
  className?: string;
}) {
  const context = useKanban();
  const card = resolveCardData(context.columns, id, data, priority);
  const reduced = useReducedMotion();
  const visible = !context.cardFilter || context.cardFilter(card);
  const interactive = !context.disabled && !context.readOnly;
  const draggable = interactive && !context.cardFilter && visible;
  const keyboardDraggable = draggable && context.enableKeyboard;

  const sortable = useSortable({
    id: "kanban-card:" + id,
    data: { cardId: id, columnId },
    disabled: !draggable,
    transition:
      reduced || context.keyboardDragging
        ? null
        : { duration: 200, easing: "cubic-bezier(0.23, 1, 0.32, 1)" },
  });

  const dragHandlers = createCardDragHandlers(
    draggable,
    keyboardDraggable,
    sortable.listeners,
  );

  return {
    card,
    visible,
    interactive,
    draggable,
    sortable,
    dragHandlers,
    cardStyle: getKanbanCardStyle({
      style,
      transform: sortable.transform,
      transition: sortable.transition,
      reduced,
      keyboardDragging: context.keyboardDragging,
    }),
    ...getKanbanCardPresentation({
      card,
      priority,
      draggable,
      keyboardDraggable,
      isDragging: sortable.isDragging,
      ariaDescribedBy,
      sortableDescribedBy: sortable.attributes["aria-describedby"],
      tabIndex,
      className,
    }),
  };
}

function KanbanCard({
  id,
  columnId,
  data,
  priority,
  children,
  className,
  style,
  ref,
  ...props
}: KanbanCardProps) {
  const {
    card,
    visible,
    interactive,
    draggable,
    sortable,
    dragHandlers,
    resolvedTabIndex,
    describedBy,
    cardStyle,
    cardClassName,
  } = useKanbanCardState({
    id,
    columnId,
    data,
    priority,
    ariaDescribedBy: props["aria-describedby"],
    tabIndex: props.tabIndex,
    style,
    className,
  });

  return (
    <div
      {...mergeProps(props, dragHandlers)}
      ref={(node) => {
        sortable.setNodeRef(node);
        sortable.setActivatorNodeRef(node);

        return assignRef(ref, node);
      }}
      data-slot="kanban-card"
      data-card-id={id}
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- This positioned or sortable div retains its public ref and layout while participating in an ARIA list.
      role="listitem"
      tabIndex={resolvedTabIndex}
      aria-roledescription={draggable ? "draggable card" : undefined}
      aria-describedby={describedBy}
      hidden={!visible}
      data-dragging={sortable.isDragging || undefined}
      data-interactive={interactive || undefined}
      data-blocked={!!card.blockedReason || undefined}
      style={cardStyle}
      className={cardClassName}
    >
      <span
        data-slot="kanban-card-elevation"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-0 shadow-md transition-opacity duration-150 [@media(hover:hover)_and_(pointer:fine)]:group-data-interactive/kanban-card:group-hover/kanban-card:opacity-100 group-data-dragging/kanban-card:opacity-0 motion-reduce:transition-none"
      />
      <KanbanCardBody card={card} id={id} columnId={columnId}>
        {children}
      </KanbanCardBody>
    </div>
  );
}

function KanbanCardBody({
  card,
  id,
  columnId,
  children,
}: {
  card: KanbanCardData;
  id: string;
  columnId: string;
  children?: React.ReactNode;
}) {
  const { disabled, readOnly, onCardClick, openMove } = useKanban();

  return (
    <KanbanCardContent
      card={card}
      titleAction={
        onCardClick && (
          <Button
            data-slot="kanban-card-open"
            type="button"
            variant="ghost"
            disabled={disabled}
            className="h-auto w-full justify-start rounded-sm p-0 text-start text-sm font-medium leading-5 whitespace-normal motion-reduce:transition-none"
            onClick={() => onCardClick(card, columnId)}
          >
            {card.title || "Untitled card"}
          </Button>
        )
      }
      moveAction={
        !readOnly && (
          <Button
            data-slot="kanban-card-move"
            type="button"
            variant="ghost"
            size="sm"
            className="ms-auto px-2 text-muted-foreground motion-reduce:transition-none"
            disabled={disabled}
            onClick={(event) => openMove(id, event.currentTarget)}
          >
            Move card
          </Button>
        )
      }
    >
      {children}
    </KanbanCardContent>
  );
}

type KanbanHeaderProps = React.ComponentProps<"div">;

function KanbanHeader({ className, ...props }: KanbanHeaderProps) {
  return (
    <div
      {...props}
      data-slot="kanban-header"
      className={cn(
        "mb-4 flex min-w-0 flex-wrap items-center justify-between gap-2",
        className,
      )}
    />
  );
}

type KanbanAddColumnProps = React.ComponentProps<typeof Button>;

function KanbanAddColumn({
  className,
  children,
  ...props
}: KanbanAddColumnProps) {
  const context = useKanban();

  return (
    <Button
      {...props}
      type="button"
      data-slot="kanban-add-column"
      disabled={context.disabled || context.readOnly || props.disabled}
      variant={props.variant ?? "outline"}
      className={cn(
        kanbanColumnVariants({ size: context.columnSize }),
        "h-auto min-h-24",
        className,
      )}
    >
      {children ?? (
        <>
          <IconPlus aria-hidden="true" className="size-4" />
          Add column
        </>
      )}
    </Button>
  );
}

interface KiraKanbanProps extends Omit<KanbanProps, "children" | "cardFilter"> {
  title?: string;
  searchable?: boolean;
  blockedFilter?: boolean;
  loading?: boolean;
  error?: string;
  onRetry?: () => void;
}

function getKiraKanbanStatus(
  loading: boolean,
  error: string | undefined,
  filtered: boolean,
) {
  if (loading) return "Loading work…";

  if (error) return error;

  if (filtered)
    return "Filtered view. Use Move card to change a card's column or position; capacity counts include all work.";

  return "Drag a card or use Move card to organize work.";
}

function matchesKanbanCard(
  card: KanbanCardData,
  needle: string,
  filterBlocked: boolean,
) {
  return (
    (!filterBlocked || !!card.blockedReason) &&
    (!needle ||
      [
        card.title,
        card.description,
        card.blockedReason,
        card.assignee?.name,
        ...(card.tags ?? []),
      ]
        .join(" ")
        .toLocaleLowerCase()
        .includes(needle))
  );
}

function KiraKanbanToolbar({
  title,
  searchable,
  searchId,
  query,
  setQuery,
  blockedFilter,
  onlyBlocked,
  setOnlyBlocked,
  filtered,
}: {
  title: string;
  searchable: boolean;
  searchId: string;
  query: string;
  setQuery: React.Dispatch<React.SetStateAction<string>>;
  blockedFilter: boolean;
  onlyBlocked: boolean;
  setOnlyBlocked: React.Dispatch<React.SetStateAction<boolean>>;
  filtered: boolean;
}) {
  return (
    <KanbanHeader>
      <h3 className="text-base font-semibold">{title}</h3>
      <div className="flex min-w-0 flex-wrap items-end gap-2">
        {searchable && (
          <div data-slot="kira-kanban-search" className="min-w-0 space-y-1">
            <label htmlFor={searchId} className="text-xs text-muted-foreground">
              Find work
            </label>
            <Input
              id={searchId}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Title, owner or tag"
            />
          </div>
        )}
        {blockedFilter && (
          <Button
            data-slot="kira-kanban-blocked-filter"
            type="button"
            size="sm"
            variant={onlyBlocked ? "secondary" : "outline"}
            aria-pressed={onlyBlocked}
            onClick={() => setOnlyBlocked(!onlyBlocked)}
          >
            Blocked work
          </Button>
        )}
        {filtered && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => {
              setQuery("");
              setOnlyBlocked(false);
            }}
          >
            Clear filters
          </Button>
        )}
      </div>
    </KanbanHeader>
  );
}

function getKiraKanbanFilterState(
  searchable: boolean,
  blockedFilter: boolean,
  query: string,
  onlyBlocked: boolean,
) {
  const needle = searchable ? query.trim().toLocaleLowerCase() : "";
  const filterBlocked = blockedFilter && onlyBlocked;

  return { needle, filterBlocked, filtered: !!needle || filterBlocked };
}

function KiraKanbanStatus({
  loadingId,
  loading,
  error,
  filtered,
  onRetry,
  columns,
  defaultColumns,
}: {
  loadingId: string;
  loading: boolean;
  error?: string;
  filtered: boolean;
  onRetry?: () => void;
  columns?: KanbanColumnData[];
  defaultColumns?: KanbanColumnData[];
}) {
  const hasColumns = !!(columns ?? defaultColumns)?.length;

  return (
    <>
      <p
        id={loadingId}
        data-slot="kira-kanban-feedback"
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- This existing live region preserves its block layout and div ref contract; output introduces form-associated semantics.
        role="status"
        className="text-sm text-muted-foreground"
      >
        {getKiraKanbanStatus(loading, error, filtered)}
      </p>
      {error && onRetry && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={loading}
          onClick={onRetry}
        >
          Retry loading
        </Button>
      )}
      {loading && !hasColumns && (
        <div
          data-slot="kira-kanban-loading"
          className="flex gap-4 overflow-hidden"
          aria-hidden="true"
        >
          {[0, 1, 2].map((key) => (
            <Skeleton
              key={key}
              animated={false}
              className="h-48 w-64 shrink-0"
            />
          ))}
        </div>
      )}
    </>
  );
}

function KiraKanban({
  title = "Work board",
  searchable = true,
  blockedFilter = true,
  loading = false,
  error,
  onRetry,
  ...props
}: KiraKanbanProps) {
  const [query, setQuery] = React.useState("");
  const [onlyBlocked, setOnlyBlocked] = React.useState(false);
  const searchId = React.useId();
  const loadingId = React.useId();

  const { needle, filterBlocked, filtered } = getKiraKanbanFilterState(
    searchable,
    blockedFilter,
    query,
    onlyBlocked,
  );

  return (
    <div
      data-slot="kira-kanban"
      aria-busy={loading}
      className="min-w-0 space-y-3"
    >
      <KiraKanbanToolbar
        title={title}
        searchable={searchable}
        searchId={searchId}
        query={query}
        setQuery={setQuery}
        blockedFilter={blockedFilter}
        onlyBlocked={onlyBlocked}
        setOnlyBlocked={setOnlyBlocked}
        filtered={filtered}
      />
      <KiraKanbanStatus
        loadingId={loadingId}
        loading={loading}
        error={error}
        filtered={filtered}
        onRetry={onRetry}
        columns={props.columns}
        defaultColumns={props.defaultColumns}
      />
      <Kanban
        {...props}
        disabled={props.disabled || loading}
        disabledReason={
          loading
            ? "Refreshing work; your board stays visible."
            : props.disabledReason
        }
        cardFilter={
          filtered
            ? (card) => matchesKanbanCard(card, needle, filterBlocked)
            : undefined
        }
        aria-describedby={[props["aria-describedby"], loadingId]
          .filter(Boolean)
          .join(" ")}
      />
    </div>
  );
}

export {
  Kanban,
  KanbanColumn,
  KanbanCard,
  KanbanHeader,
  KanbanAddColumn,
  KiraKanban,
  useKanban,
  kanbanVariants,
  kanbanColumnVariants,
  kanbanCardVariants,
};

export type {
  KanbanCardData,
  KanbanColumnData,
  KanbanMoveDetails,
  KanbanProps,
  KanbanColumnProps,
  KanbanCardProps,
  KanbanHeaderProps,
  KanbanAddColumnProps,
  KiraKanbanProps,
  KanbanContextValue,
};
