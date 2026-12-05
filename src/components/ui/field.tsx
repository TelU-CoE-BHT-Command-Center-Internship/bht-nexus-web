"use client";

import { Field as FieldPrimitive } from "@base-ui/react/field";
import { cn } from "cn";

function Field({ className, ...props }: FieldPrimitive.Root.Props) {
  return (
    <FieldPrimitive.Root
      data-slot="field"
      className={cn("grid min-w-0 content-start gap-[0.32rem]", className)}
      {...props}
    />
  );
}

function FieldLabel({ className, ...props }: FieldPrimitive.Label.Props) {
  return (
    <FieldPrimitive.Label
      data-slot="field-label"
      className={cn(
        "text-[0.67rem] font-[690] leading-[1.35] text-[#2d405c]",
        className,
      )}
      {...props}
    />
  );
}

function FieldControl({ className, ...props }: FieldPrimitive.Control.Props) {
  return (
    <FieldPrimitive.Control
      data-slot="field-control"
      className={cn(
        "min-h-8 w-full min-w-0 rounded-lg border border-[#cbd7e5] bg-white px-[0.72rem] py-[0.34rem] text-[0.72rem] leading-[1.42] text-[#233851] shadow-[0_1px_2px_rgb(16_24_40/4%)] transition-colors outline-none placeholder:text-[#8090a4] hover:border-[#aebed1] focus:border-[#6ea0d8] focus:shadow-[0_1px_2px_rgb(16_24_40/4%),0_0_0_0.2rem_rgb(24_92_168/10%)] disabled:cursor-not-allowed disabled:border-[#dce4ee] disabled:bg-[var(--color-nexus-surface-subtle)] disabled:text-muted-foreground disabled:shadow-none aria-invalid:border-[#cf6575] aria-invalid:bg-[#fffafb] aria-invalid:shadow-[0_0_0_0.2rem_rgb(207_101_117/9%)]",
        className,
      )}
      {...props}
    />
  );
}

function FieldDescription({
  className,
  ...props
}: FieldPrimitive.Description.Props) {
  return (
    <FieldPrimitive.Description
      data-slot="field-description"
      className={cn("text-[0.61rem] leading-[1.4] text-[#718198]", className)}
      {...props}
    />
  );
}

function FieldError({ className, ...props }: FieldPrimitive.Error.Props) {
  return (
    <FieldPrimitive.Error
      data-slot="field-error"
      className={cn(
        "text-[0.61rem] font-[620] leading-[1.4] text-[#aa2639]",
        className,
      )}
      {...props}
    />
  );
}

export { Field, FieldControl, FieldDescription, FieldError, FieldLabel };
