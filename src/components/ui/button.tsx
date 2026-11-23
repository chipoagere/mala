import { ButtonHTMLAttributes, forwardRef } from "react";
import Link from "next/link";

type Variant = "primary" | "secondary" | "ghost" | "danger";

const styles: Record<Variant, string> = {
  primary: "bg-dark text-white hover:bg-dark/85",
  secondary: "bg-cream text-dark border border-dark/10 hover:bg-dark/10",
  ghost: "bg-transparent text-dark hover:bg-dark/5",
  danger: "bg-white text-dark border border-dark hover:bg-dark hover:text-white",
};

const base =
  "inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 font-semibold text-sm transition disabled:opacity-50 disabled:cursor-not-allowed";

export const Button = forwardRef<
  HTMLButtonElement,
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }
>(({ className = "", variant = "primary", ...props }, ref) => (
  <button ref={ref} className={`${base} ${styles[variant]} ${className}`} {...props} />
));
Button.displayName = "Button";

export function LinkButton({
  href,
  variant = "primary",
  className = "",
  children,
}: {
  href: string;
  variant?: Variant;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Link href={href} className={`${base} ${styles[variant]} ${className}`}>
      {children}
    </Link>
  );
}
