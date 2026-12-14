import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "tactile-press inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-medium transition-[color,background-color,border-color,box-shadow,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-background)] disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 cursor-pointer",
  {
    variants: {
      variant: {
        default:
          "bg-[var(--color-accent)] text-[var(--color-accent-foreground)] shadow-[var(--shadow-xs)] hover:bg-[var(--color-accent-hover)]",
        sunrise:
          "rounded-full bg-[image:var(--gradient-sunrise-pill)] text-white shadow-[var(--shadow-sunrise-pill)] hover:brightness-105",
        secondary:
          "bg-[var(--color-surface-2)] text-[var(--color-foreground)] border border-[var(--color-border)] hover:bg-[var(--color-surface-3)] hover:border-[var(--color-border-strong)]",
        outline:
          "border border-[var(--color-border)] bg-[var(--color-surface-1)] text-[var(--color-foreground)] shadow-[var(--shadow-xs)] hover:border-[var(--color-border-strong)] hover:bg-[var(--color-surface-2)]",
        ghost:
          "text-[var(--color-secondary-foreground)] hover:bg-[var(--color-surface-2)] hover:text-[var(--color-foreground)]",
        destructive:
          "border border-[var(--color-priority-critical-border)] bg-[var(--color-priority-critical-bg)] text-[var(--color-priority-critical-text)] hover:brightness-105",
      },
      size: {
        sm: "h-8 px-3 text-xs",
        default: "h-9.5 px-4 py-2",
        lg: "h-11 px-6 text-sm",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { buttonVariants };
