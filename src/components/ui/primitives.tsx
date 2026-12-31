import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-volt/80 focus-visible:ring-offset-2 focus-visible:ring-offset-arena-900 disabled:pointer-events-none disabled:opacity-40 active:scale-[0.98]",
  {
    variants: {
      variant: {
        default: "bg-volt text-arena-950 hover:bg-volt-light font-bold shadow-sm",
        orange: "bg-court text-white hover:bg-court-light font-bold",
        blue: "bg-teamA text-white hover:bg-teamA-light font-bold",
        chalk: "bg-chalk text-arena-950 hover:bg-white font-bold",
        secondary:
          "bg-arena-800 text-chalk border border-arena-700 hover:bg-arena-700 hover:border-arena-600",
        outline:
          "border border-arena-700 bg-transparent text-chalk hover:bg-arena-800 hover:border-arena-600",
        ghost: "text-slate-300 hover:bg-arena-800/80 hover:text-chalk",
        destructive:
          "bg-red-600/90 text-white hover:bg-red-500 border border-red-500/40",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-8 rounded-lg px-3 text-xs",
        lg: "h-12 rounded-2xl px-6 text-base",
        xl: "h-14 rounded-2xl px-8 text-lg",
        icon: "h-9 w-9 rounded-xl",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button
      ref={ref}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
);
Button.displayName = "Button";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider transition-colors",
  {
    variants: {
      variant: {
        default: "bg-volt/15 text-volt border border-volt/30",
        live: "bg-red-500/20 text-red-300 border border-red-500/40",
        orange: "bg-court/20 text-orange-300 border border-court/40",
        blue: "bg-teamA/20 text-blue-300 border border-teamA/40",
        emerald: "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40",
        muted: "bg-arena-800 text-slate-300 border border-arena-700",
        chalk: "bg-chalk text-arena-950 border border-chalk-dark",
      },
    },
    defaultVariants: {
      variant: "muted",
    },
  }
);

export function Badge({
  className,
  variant,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export function Card({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-arena-700/80 bg-arena-850/90 text-chalk",
        className
      )}
      {...props}
    />
  );
}

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      "flex h-10 w-full rounded-xl border border-arena-700 bg-arena-900/90 px-3.5 py-2 text-sm text-chalk placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-volt/70 focus-visible:border-volt disabled:cursor-not-allowed disabled:opacity-50 transition-colors",
      className
    )}
    {...props}
  />
));
Input.displayName = "Input";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      "flex min-h-[84px] w-full rounded-xl border border-arena-700 bg-arena-900/90 px-3.5 py-2.5 text-sm text-chalk placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-volt/70 focus-visible:border-volt disabled:cursor-not-allowed disabled:opacity-50 transition-colors",
      className
    )}
    {...props}
  />
));
Textarea.displayName = "Textarea";

export const SelectField = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, children, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      "flex h-10 w-full rounded-xl border border-arena-700 bg-arena-900/95 px-3 py-2 text-sm text-chalk focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-volt/70 focus-visible:border-volt disabled:cursor-not-allowed disabled:opacity-50 transition-colors",
      className
    )}
    {...props}
  >
    {children}
  </select>
));
SelectField.displayName = "SelectField";

export function Label({
  className,
  ...props
}: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      className={cn(
        "text-xs font-bold uppercase tracking-wider text-slate-300",
        className
      )}
      {...props}
    />
  );
}

export function Switch({
  checked,
  onCheckedChange,
  label,
  disabled,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onCheckedChange(!checked)}
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-volt disabled:opacity-50",
        checked ? "bg-volt" : "bg-arena-700"
      )}
    >
      <span
        className={cn(
          "pointer-events-none block h-4 w-4 rounded-full bg-arena-950 shadow transition-transform",
          checked ? "translate-x-5" : "translate-x-0.5"
        )}
      />
    </button>
  );
}

export function EyebrowPill({
  children,
  tone = "volt",
  className,
}: {
  children: React.ReactNode;
  tone?: "volt" | "orange" | "blue" | "light";
  className?: string;
}) {
  const tones = {
    volt: "bg-volt/15 text-volt border-volt/35",
    orange: "bg-court/15 text-orange-300 border-court/40",
    blue: "bg-teamA/15 text-blue-300 border-teamA/40",
    light: "bg-arena-900/10 text-arena-900 border-arena-900/20",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-bold uppercase tracking-[0.16em]",
        tones[tone],
        className
      )}
    >
      <span
        className={cn(
          "h-1.5 w-1.5 rounded-full",
          tone === "volt" && "bg-volt",
          tone === "orange" && "bg-court",
          tone === "blue" && "bg-teamA",
          tone === "light" && "bg-court"
        )}
      />
      {children}
    </span>
  );
}

export function SectionHeader({
  eyebrow,
  title,
  highlight,
  description,
  actions,
  number,
}: {
  eyebrow?: string;
  title: string;
  highlight?: string;
  description?: string;
  actions?: React.ReactNode;
  number?: string;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="space-y-1.5">
        {eyebrow && <EyebrowPill>{eyebrow}</EyebrowPill>}
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-tight leading-none text-chalk">
          {number && <span className="text-court mr-2">{number}.</span>}
          {title}{" "}
          {highlight && <span className="text-volt">{highlight}</span>}
        </h1>
        {description && (
          <p className="text-sm text-slate-400 max-w-2xl">{description}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <Card className="p-10 text-center flex flex-col items-center justify-center gap-3 border-dashed border-arena-700 bg-arena-850/40">
      <div className="h-12 w-12 rounded-2xl bg-arena-800 border border-arena-700 flex items-center justify-center text-volt">
        {icon}
      </div>
      <h3 className="font-display text-2xl font-bold uppercase tracking-tight">{title}</h3>
      <p className="text-sm text-slate-400 max-w-md">{description}</p>
      {action && <div className="mt-2">{action}</div>}
    </Card>
  );
}
