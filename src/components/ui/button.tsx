import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Slot } from "radix-ui"

// Controls are pills. `default` is the one ink pill, `outline` the secondary. A pressed toggle
// (aria-pressed) takes the blue selection fill whatever its variant.
const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-full border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-[color,background-color,border-color,opacity] duration-150 select-none disabled:cursor-not-allowed disabled:text-ink-off aria-pressed:border-transparent aria-pressed:bg-brand-soft aria-pressed:text-brand-ink aria-invalid:border-destructive [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground hover:opacity-88 active:opacity-80 disabled:opacity-100",
        outline:
          "border-border bg-card text-foreground hover:bg-track active:bg-chip aria-expanded:bg-track disabled:bg-card",
        secondary:
          "bg-track text-foreground hover:bg-chip aria-expanded:bg-chip disabled:bg-track",
        ghost:
          "text-ink-2 hover:bg-track hover:text-foreground active:bg-chip aria-expanded:bg-track aria-expanded:text-foreground disabled:bg-transparent",
        destructive:
          "bg-danger-soft text-destructive hover:opacity-88 disabled:opacity-100",
        link: "text-brand-ink underline-offset-4 hover:underline disabled:no-underline",
      },
      size: {
        default:
          "h-10 gap-2 px-4 has-data-[icon=inline-end]:pr-3.5 has-data-[icon=inline-start]:pl-3.5",
        xs: "h-7 gap-1 px-2.5 text-xs has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2 [&_svg:not([class*='size-'])]:size-3.5",
        sm: "h-8 gap-1.5 px-3 text-[0.8125rem] has-data-[icon=inline-end]:pr-2.5 has-data-[icon=inline-start]:pl-2.5 [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-10 gap-2 px-5 has-data-[icon=inline-end]:pr-4 has-data-[icon=inline-start]:pl-4",
        icon: "size-10 [&_svg:not([class*='size-'])]:size-[17px]",
        "icon-xs": "size-6 rounded-md [&_svg:not([class*='size-'])]:size-3.5",
        "icon-sm": "size-7 rounded-md",
        "icon-lg": "size-10 [&_svg:not([class*='size-'])]:size-[17px]",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
