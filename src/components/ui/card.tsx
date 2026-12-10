import * as React from "react"
import { cn } from "cn"
import { Slot } from "radix-ui"

type PartProps = React.ComponentProps<"div"> & { asChild?: boolean }

// A white hairline card: 16px radius, no shadow. The header is a 58px row with a bottom hairline.
function Card({
  className,
  size = "default",
  ...props
}: React.ComponentProps<"div"> & { size?: "default" | "sm" }) {
  return (
    <div
      data-slot="card"
      data-size={size}
      className={cn(
        "group/card flex flex-col gap-(--card-spacing) overflow-hidden rounded-2xl border bg-card py-(--card-spacing) text-sm text-ink-2 [--card-spacing:--spacing(4.5)] has-data-[slot=card-footer]:pb-0 has-data-[slot=card-header]:pt-0 data-[size=sm]:[--card-spacing:--spacing(4)]",
        className
      )}
      {...props}
    />
  )
}

function CardHeader({ className, asChild, ...props }: PartProps) {
  const Comp = asChild ? Slot.Root : "div"
  return (
    <Comp
      data-slot="card-header"
      className={cn(
        "group/card-header flex min-h-[58px] shrink-0 items-center gap-3 border-b px-(--card-spacing) py-2",
        className
      )}
      {...props}
    />
  )
}

/** The small bordered box that leads a card header. */
function CardIcon({ className, asChild, ...props }: PartProps) {
  const Comp = asChild ? Slot.Root : "div"
  return (
    <Comp
      data-slot="card-icon"
      aria-hidden
      className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-[9px] border text-ink-2 [&_svg:not([class*='size-'])]:size-4",
        className
      )}
      {...props}
    />
  )
}

function CardTitle({ className, asChild, ...props }: PartProps) {
  const Comp = asChild ? Slot.Root : "div"
  return (
    <Comp
      data-slot="card-title"
      className={cn(
        "min-w-0 font-heading text-[0.9375rem] leading-snug font-[550] tracking-[-0.01em] text-foreground",
        className
      )}
      {...props}
    />
  )
}

function CardDescription({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-description"
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  )
}

/** The one right-hand item of a card header: a count, a chip or a control. */
function CardAction({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-action"
      className={cn(
        "ml-auto flex shrink-0 items-center gap-2 text-[0.78125rem] text-muted-foreground tabular-nums",
        className
      )}
      {...props}
    />
  )
}

function CardContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-content"
      className={cn("px-(--card-spacing)", className)}
      {...props}
    />
  )
}

function CardFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-footer"
      className={cn(
        "flex items-center border-t px-(--card-spacing) py-3",
        className
      )}
      {...props}
    />
  )
}

export {
  Card,
  CardHeader,
  CardFooter,
  CardIcon,
  CardTitle,
  CardAction,
  CardDescription,
  CardContent,
}
