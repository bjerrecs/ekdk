import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Slot } from "radix-ui"

// Chips are pills on a soft fill and always carry words. `outline` is the tag: a squared outline
// for codes such as ICAO identifiers and runways.
const badgeVariants = cva(
  "group/badge inline-flex h-5.5 w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-full border border-transparent px-2 text-xs font-medium whitespace-nowrap has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&>svg]:pointer-events-none [&>svg]:size-3!",
  {
    variants: {
      variant: {
        default: "bg-chip text-ink-2",
        secondary: "bg-chip text-ink-2",
        info: "bg-brand-soft text-brand-ink in-data-[state=selected]:bg-card",
        success: "bg-ok-soft text-ok",
        warning: "bg-warn-soft text-warning",
        destructive: "bg-danger-soft text-destructive",
        outline: "rounded-sm border-line-strong px-1.5 text-ink-2 tabular-nums",
        ghost: "text-ink-2",
        link: "text-brand-ink underline-offset-4 hover:underline",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Badge({
  className,
  variant = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"span"> &
  VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "span"

  return (
    <Comp
      data-slot="badge"
      data-variant={variant}
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  )
}

export { Badge, badgeVariants }
