import { useId, useRef, useState, type FormEvent } from "react";
import { ApiError } from "@/api/client";
import { createKey, updateKey } from "@/api/keys";
import type { ApiKeyWithSecret } from "@/api/types";
import { brand } from "@/brands";
import { CopyButton } from "@/components/copy-button";
import { FormError } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Dialog, DialogFooter } from "@/components/ui/dialog";
import { Input, Label } from "@/components/ui/input";
import { errorMessage, fieldMessage } from "@/lib/error-messages";
import { keysCopy } from "./keys.copy";
import { LimitField } from "./limit-field";
import { limitErrorReason, readLimitChange } from "./spend-limit";

// A new key has no limit and no spend yet.
const NEW_KEY = { monthly_limit_nano: null, spent_this_month_nano: "0" };

interface CreateKeyDialogProps {
  /** keys_update: the limit is set by a second request that changes the new key. */
  canSetLimit: boolean;
  onClose: () => void;
  onCreated: () => void;
}

export function CreateKeyDialog({ canSetLimit, onClose, onCreated }: CreateKeyDialogProps) {
  const copy = keysCopy.createDialog;
  const withLimit = brand.features.spendLimits && canSetLimit;
  const nameId = useId();
  const errorId = useId();
  const limitRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [limit, setLimit] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [nameError, setNameError] = useState<string | undefined>();
  const [limitError, setLimitError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);
  const [created, setCreated] = useState<ApiKeyWithSecret | null>(null);
  const [limitProblem, setLimitProblem] = useState<string | null>(null);
  const attemptKey = useRef(crypto.randomUUID());

  async function submit(event: FormEvent) {
    event.preventDefault();
    setNameError(undefined);
    setLimitError(undefined);
    setFormError(null);

    const limitChange = withLimit ? readLimitChange(limit, NEW_KEY) : ({ kind: "unchanged" } as const);
    if (limitChange.kind === "invalid") {
      setLimitError(fieldMessage("monthly_limit_nano", limitChange.reason));
      limitRef.current?.focus();
      return;
    }

    setSubmitting(true);
    let key: ApiKeyWithSecret;
    try {
      key = await createKey(name, attemptKey.current);
    } catch (error) {
      // A definite answer from the server ends the attempt. The key is kept
      // only when we can't tell whether the request arrived, so that a retry
      // can't create a second key.
      const lost = error instanceof ApiError && error.code === "network";
      if (!lost) attemptKey.current = crypto.randomUUID();

      const field = error instanceof ApiError ? fieldMessage("name", error.fields.name) : undefined;
      if (field) setNameError(field);
      else setFormError(errorMessage(error));
      setSubmitting(false);
      return;
    }

    // The key exists now and its secret is shown only once, so a refused limit
    // is reported next to the secret instead of keeping the form open.
    if (limitChange.kind === "changed") {
      try {
        await updateKey(key.id, { monthly_limit_nano: limitChange.nano });
      } catch (error) {
        // Without an answer the limit may have been set. The list reloads, so the table shows it.
        if (error instanceof ApiError && error.code === "network") {
          setLimitProblem(copy.limitUnconfirmed);
        } else {
          const reason = fieldMessage("monthly_limit_nano", limitErrorReason(error)) ?? errorMessage(error);
          setLimitProblem(copy.limitNotSet(reason));
        }
      }
    }
    setCreated(key);
    setSubmitting(false);
    onCreated();
  }

  if (created) {
    return (
      <Dialog open onOpenChange={onClose} title={copy.createdTitle} description={copy.createdDescription}>
        {limitProblem ? (
          <div className="mb-3">
            <FormError message={limitProblem} />
          </div>
        ) : null}
        <p className="text-sm font-medium">{copy.secretLabel}</p>
        <div className="mt-2 flex items-center gap-2">
          <code className="min-w-0 flex-1 break-all rounded-control bg-muted px-3 py-2 font-mono text-xs">
            {created.secret}
          </code>
          <CopyButton value={created.secret} label={copy.copy} copiedLabel={copy.copied} />
        </div>
        <DialogFooter>
          <Button onClick={onClose}>{copy.done}</Button>
        </DialogFooter>
      </Dialog>
    );
  }

  return (
    // The key exists as soon as the POST arrives: closing before the answer would lose its secret.
    <Dialog
      open
      onOpenChange={onClose}
      dismissible={!submitting}
      title={copy.title}
      description={copy.description}
    >
      <form noValidate onSubmit={(event) => void submit(event)} className="space-y-3">
        <div className="space-y-1.5">
          <Label htmlFor={nameId}>{copy.nameLabel}</Label>
          <Input
            id={nameId}
            value={name}
            placeholder={copy.namePlaceholder}
            autoComplete="off"
            aria-invalid={nameError ? true : undefined}
            aria-describedby={nameError ? errorId : undefined}
            onChange={(event) => setName(event.target.value)}
          />
          <FormError id={errorId} message={nameError ?? null} />
        </div>
        {withLimit ? (
          <LimitField value={limit} onChange={setLimit} error={limitError} hint={copy.limitHint} inputRef={limitRef} />
        ) : null}
        <FormError message={formError} />
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={submitting}>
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
