"use client";

import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type SortableListProps = {
  /** Array of string IDs in the current order. */
  items: string[];
  /** Called with (activeId, overId) when a drag ends over a valid target. */
  onReorder: (activeId: string, overId: string) => void;
  children: ReactNode;
  disabled?: boolean;
};

/**
 * Wraps a list of items with drag-and-drop reordering via `@dnd-kit`.
 *
 * Each child must use `SortableItem` to be draggable.
 */
export function SortableList({
  items,
  onReorder,
  children,
  disabled,
}: SortableListProps) {
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 8 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      onReorder(String(active.id), String(over.id));
    }
  }

  if (disabled) {
    return <>{children}</>;
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={handleDragEnd}
    >
      <SortableContext items={items} strategy={verticalListSortingStrategy}>
        {children}
      </SortableContext>
    </DndContext>
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type SortableListeners = Record<string, any> | undefined;

type SortableItemProps = {
  id: string;
  /** Render prop that receives drag listeners for a DragHandle. */
  children: (listeners: SortableListeners) => ReactNode;
  disabled?: boolean;
};

/**
 * Wraps a single list item to make it sortable.
 * Provides drag listeners via a render-prop child.
 */
export function SortableItem({ id, children, disabled }: SortableItemProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id, disabled });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(isDragging && "relative z-10 opacity-80 shadow-lg")}
      {...attributes}
    >
      {children(listeners)}
    </div>
  );
}

type DragHandleProps = {
  listeners?: SortableListeners;
  disabled?: boolean;
  className?: string;
};

/**
 * A visible drag handle (⠿ grip icon) that the user grabs to reorder.
 */
export function DragHandle({
  listeners,
  disabled,
  className,
}: DragHandleProps) {
  return (
    <button
      type="button"
      aria-label="Reordenar"
      tabIndex={-1}
      className={cn(
        "flex size-8 shrink-0 cursor-grab items-center justify-center rounded text-muted transition-colors hover:bg-mint hover:text-ink active:cursor-grabbing",
        disabled && "pointer-events-none opacity-30",
        className,
      )}
      {...listeners}
    >
      <svg
        width="16"
        height="16"
        viewBox="0 0 16 16"
        fill="currentColor"
        aria-hidden
      >
        <circle cx="5" cy="3" r="1.5" />
        <circle cx="11" cy="3" r="1.5" />
        <circle cx="5" cy="8" r="1.5" />
        <circle cx="11" cy="8" r="1.5" />
        <circle cx="5" cy="13" r="1.5" />
        <circle cx="11" cy="13" r="1.5" />
      </svg>
    </button>
  );
}
