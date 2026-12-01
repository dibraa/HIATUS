"use client";

import { Button, type ButtonSize, type ButtonVariant } from "./button";

export function RetryButton({
  variant = "outline",
  size = "md",
  className,
  href,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  href?: string;
}) {
  return (
    <Button
      variant={variant}
      size={size}
      className={className}
      data-click-limit="off"
      onClick={() => {
        if (href) window.location.assign(href);
        else window.location.reload();
      }}
    >
      Try again
    </Button>
  );
}
