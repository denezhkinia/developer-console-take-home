import { useId, type ReactNode, type Ref } from "react";
import { FormError } from "@/components/states";
import { Input, Label } from "@/components/ui/input";
import { keysCopy } from "./keys.copy";

interface LimitFieldProps {
  value: string;
  onChange: (value: string) => void;
  error: string | undefined;
  hint: string;
  inputRef: Ref<HTMLInputElement>;
  /** Next to the input, e.g. a button that clears it. */
  action?: ReactNode;
}

/** Monthly spend limit in USD; empty means no limit. */
export function LimitField({ value, onChange, error, hint, inputRef, action }: LimitFieldProps) {
  const copy = keysCopy.limitField;
  const id = useId();
  const hintId = useId();
  const errorId = useId();
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{copy.label}</Label>
      <div className="flex gap-2">
        <Input
          ref={inputRef}
          id={id}
          className="min-w-0"
          value={value}
          inputMode="decimal"
          autoComplete="off"
          placeholder={copy.placeholder}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${errorId} ${hintId}` : hintId}
          onChange={(event) => onChange(event.target.value)}
        />
        {action}
      </div>
      <FormError id={errorId} message={error ?? null} />
      <p id={hintId} className="text-xs text-muted-foreground">
        {hint}
      </p>
    </div>
  );
}
