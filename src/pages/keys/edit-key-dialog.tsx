import { useId, useRef, useState, type FormEvent } from "react";
import { ApiError } from "@/api/client";
import { updateKey } from "@/api/keys";
import type { ApiKey, UpdateKeyRequest } from "@/api/types";
import { brand } from "@/brands";
import { FormError } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Dialog, DialogFooter } from "@/components/ui/dialog";
import { Input, Label } from "@/components/ui/input";
import { errorMessage, fieldMessage } from "@/lib/error-messages";
import { formatNanoUsd, nanoToUsdInput } from "@/lib/money";
import { keysCopy } from "./keys.copy";
import { readLimitChange } from "./spend-limit";

interface EditKeyDialogProps {
  apiKey: ApiKey;
  onClose: () => void;
  onSaved: (key: ApiKey) => void;
}

export function EditKeyDialog({ apiKey, onClose, onSaved }: EditKeyDialogProps) {
  const copy = keysCopy.editDialog;
  const withLimit = brand.features.spendLimits;
  const nameId = useId();
  const nameErrorId = useId();
  const limitId = useId();
  const limitHintId = useId();
  const limitErrorId = useId();
  const limitRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(apiKey.name);
  const [limit, setLimit] = useState(apiKey.monthly_limit_nano === null ? "" : nanoToUsdInput(apiKey.monthly_limit_nano));
  const [submitting, setSubmitting] = useState(false);
  const [nameError, setNameError] = useState<string | undefined>();
  const [limitError, setLimitError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setNameError(undefined);
    setLimitError(undefined);
    setFormError(null);

    // Only changed fields: the backend rejects the limit field for some members, even unchanged.
    const changes: UpdateKeyRequest = {};
    if (name.trim() !== apiKey.name) changes.name = name;
    if (withLimit) {
      const limitChange = readLimitChange(limit, apiKey);
      if (limitChange.kind === "invalid") {
        setLimitError(fieldMessage("monthly_limit_nano", limitChange.reason));
        limitRef.current?.focus();
        return;
      }
      if (limitChange.kind === "changed") changes.monthly_limit_nano = limitChange.nano;
    }
    if (Object.keys(changes).length === 0) {
      onClose();
      return;
    }

    setSubmitting(true);
    try {
      onSaved(await updateKey(apiKey.id, changes));
      onClose();
    } catch (error) {
      const fields = error instanceof ApiError ? error.fields : {};
      const nameField = fieldMessage("name", fields.name);
      const limitField = fieldMessage("monthly_limit_nano", fields.monthly_limit_nano ?? limitRefusal(error, changes));
      if (nameField || limitField) {
        setNameError(nameField);
        setLimitError(limitField);
        if (limitField) limitRef.current?.focus();
      } else {
        setFormError(errorMessage(error));
      }
      setSubmitting(false);
    }
  }

  return (
    <Dialog open onOpenChange={onClose} title={copy.title}>
      <form noValidate onSubmit={(event) => void submit(event)} className="space-y-3">
        <div className="space-y-1.5">
          <Label htmlFor={nameId}>{copy.nameLabel}</Label>
          <Input
            id={nameId}
            value={name}
            autoComplete="off"
            aria-invalid={nameError ? true : undefined}
            aria-describedby={nameError ? nameErrorId : undefined}
            onChange={(event) => setName(event.target.value)}
          />
          <FormError id={nameErrorId} message={nameError ?? null} />
        </div>
        {withLimit ? (
          <div className="space-y-1.5">
            <Label htmlFor={limitId}>{copy.limitLabel}</Label>
            <div className="flex gap-2">
              <Input
                ref={limitRef}
                id={limitId}
                className="min-w-0"
                value={limit}
                inputMode="decimal"
                autoComplete="off"
                placeholder={copy.limitPlaceholder}
                aria-invalid={limitError ? true : undefined}
                aria-describedby={limitError ? `${limitErrorId} ${limitHintId}` : limitHintId}
                onChange={(event) => setLimit(event.target.value)}
              />
              <Button
                variant="outline"
                disabled={limit.trim() === ""}
                onClick={() => {
                  setLimit("");
                  limitRef.current?.focus();
                }}
              >
                {copy.removeLimit}
              </Button>
            </div>
            <FormError id={limitErrorId} message={limitError ?? null} />
            <p id={limitHintId} className="text-xs text-muted-foreground">
              {copy.limitHint(formatNanoUsd(apiKey.spent_this_month_nano))}
            </p>
          </div>
        ) : null}
        <FormError message={formError} />
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {copy.cancel}
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? copy.submitting : copy.submit}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}

// Limit refusals that arrive as an error code rather than a field reason.
function limitRefusal(error: unknown, changes: UpdateKeyRequest): string | undefined {
  if (!(error instanceof ApiError) || !("monthly_limit_nano" in changes)) return undefined;
  if (error.code === "limit_below_spend") return "below_spend";
  // Editing is gated on keys_update, so a refusal here is about the limit:
  // the backend lets fewer members change it than the contract says.
  if (error.code === "forbidden") return "forbidden";
  return undefined;
}
