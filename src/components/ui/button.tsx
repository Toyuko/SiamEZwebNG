// No "use client": this file must stay server-compatible. When it was a client
// component, <Button asChild><Link/></Button> used from a Server Component received a
// serialized child that failed isValidElement, so it rendered <button><a> (nested
// interactive elements, two tab stops). Keep it free of hooks and browser APIs.
import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-siam-md text-sm font-semibold transition-all duration-premium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default: "bg-siam-blue text-white hover:bg-siam-blue-light focus-visible:ring-siam-blue shadow-soft",
        primary:
          "bg-siam-yellow text-siam-navy hover:bg-siam-yellow-light focus-visible:ring-siam-yellow shadow-soft hover:shadow-card",
        outline:
          "border-2 border-siam-blue text-siam-blue bg-transparent hover:bg-siam-blue/10 focus-visible:ring-siam-blue dark:border-siam-blue-on-dark dark:text-siam-blue-on-dark",
        secondary: "bg-siam-gray text-white hover:bg-siam-gray-light focus-visible:ring-siam-gray",
        ghost: "hover:bg-siam-surface focus-visible:ring-siam-blue",
        link: "text-siam-blue underline-offset-4 hover:underline dark:text-siam-blue-on-dark",
        navy: "bg-siam-navy text-white hover:bg-siam-blue-mid focus-visible:ring-siam-navy",
        /**
         * Secondary CTA on dark/brand surfaces (hero, promo): "Chat on LINE".
         * Pair with one `primary` (yellow "Book a Service") per section.
         */
        secondaryOnDark:
          "border-2 border-white/50 bg-white/10 text-white backdrop-blur-sm hover:bg-white/20 focus-visible:ring-white focus-visible:ring-offset-siam-navy",
      },
      size: {
        sm: "h-9 px-3",
        default: "h-10 px-4",
        lg: "h-12 px-6 text-base",
        xl: "h-14 px-8 text-base sm:text-lg",
        icon: "h-10 w-10",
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
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild, ...props }, ref) => {
    const comp = buttonVariants({ variant, size, className });
    if (asChild && React.isValidElement(props.children)) {
      return React.cloneElement(props.children as React.ReactElement<{ className?: string; ref?: React.Ref<unknown> }>, {
        className: cn((props.children as React.ReactElement).props?.className, comp),
        ref,
      });
    }
    return (
      <button
        className={comp}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
