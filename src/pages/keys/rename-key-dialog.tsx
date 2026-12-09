import { useId, useState, type FormEvent } from "react";
import { ApiError } from "@/api/client";
import { updateKey } from "@/api/keys";
import type { ApiKey } from "@/api/types";
import { FormError } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Dialog, DialogFooter } from "@/components/ui/dialog";
import { Input, Label } from "@/components/ui/input";
import { errorMessage, fieldMessage } from "@/lib/error-messages";
import { keysCopy } from "./keys.copy";

interface RenameKeyDialogProps {
  apiKey: ApiKey;
  onClose: () => void;
  onSaved: (key: ApiKey) => void;
}

export function RenameKeyDialog({ apiKey, onClose, onSaved }: RenameKeyDialogProps) {
  const copy = keysCopy.renameDialog;
  const nameId = useId();
  const errorId = useId();
  const [name, setName] = useState(apiKey.name);
  const [submitting, setSubmitting] = useState(false);
  const [nameError, setNameError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setNameError(undefined);
    setFormError(null);
    try {
      onSaved(await updateKey(apiKey.id, { name }));
      onClose();
    } catch (error) {
      const field = error instanceof ApiError ? fieldMessage(error.fields.name) : undefined;
      if (field) setNameError(field);
      else setFormError(errorMessage(error));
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
            aria-describedby={nameError ? errorId : undefined}
            onChange={(event) => setName(event.target.value)}
          />
          <FormError id={errorId} message={nameError ?? null} />
        </div>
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
