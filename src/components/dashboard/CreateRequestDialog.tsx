'use client';

import { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { LoaderCircle, Plus } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import { ApiRequestError, api } from '@/lib/client-api';
import type { RequestDto } from '@/lib/types';
import { createRequestSchema, type CreateRequestInput } from '@/lib/validation';
import { cn } from '@/lib/utils';

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (request: RequestDto) => void;
};

const FIELD_ORDER = ['title', 'priority', 'skill', 'effortPoints'] as const;

const controlClass =
  'h-10 w-full rounded-lg border border-line-strong bg-raised px-3 text-sm text-ink placeholder:text-muted transition-colors hover:border-accent/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent aria-[invalid=true]:border-critical';

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="mt-1.5 text-xs text-critical">
      {message}
    </p>
  );
}

export function CreateRequestDialog({ open, onOpenChange, onCreated }: Props) {
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<CreateRequestInput>({
    resolver: zodResolver(createRequestSchema),
    defaultValues: { title: '', priority: 2, skill: 'api', effortPoints: 1 },
  });

  useEffect(() => {
    if (open) {
      reset({ title: '', priority: 2, skill: 'api', effortPoints: 1 });
      setFormError(null);
    }
  }, [open, reset]);

  const onSubmit = handleSubmit(async (values) => {
    if (submitting) return;
    setSubmitting(true);
    setFormError(null);
    try {
      const created = await api.createRequest(values);
      onCreated(created);
      onOpenChange(false);
    } catch (error) {
      if (error instanceof ApiRequestError) {
        let matchedField = false;
        if (error.fieldErrors) {
          for (const key of FIELD_ORDER) {
            const message = error.fieldErrors[key];
            if (message) {
              setError(key, { type: 'server', message });
              matchedField = true;
            }
          }
        }
        if (!matchedField) setFormError(error.message);
      } else {
        setFormError('Could not create the request. Try again.');
      }
    } finally {
      setSubmitting(false);
    }
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!submitting) onOpenChange(next);
      }}
    >
      <DialogContent aria-describedby="create-request-description">
        <form onSubmit={onSubmit} noValidate>
          <DialogTitle>Add a request</DialogTitle>
          <DialogDescription id="create-request-description" className="mt-1.5 pr-6">
            New requests join the queue as unassigned. Run assignment to give them to an agent.
          </DialogDescription>

          {formError ? (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-critical/40 bg-critical/10 px-3 py-2.5 text-sm text-critical"
            >
              {formError}
            </div>
          ) : null}

          <div className="mt-5 flex flex-col gap-4">
            <div>
              <label htmlFor="request-title" className="mb-1.5 block text-sm font-medium text-soft">
                Title
              </label>
              <input
                id="request-title"
                type="text"
                autoComplete="off"
                placeholder="For example: Checkout page returns 500"
                className={controlClass}
                aria-invalid={errors.title ? 'true' : undefined}
                aria-describedby={cn('request-title-hint', errors.title && 'request-title-error')}
                {...register('title')}
              />
              <p id="request-title-hint" className="mt-1.5 text-xs text-muted">
                Short and clear. 3 to 120 characters.
              </p>
              <FieldError id="request-title-error" message={errors.title?.message} />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="request-priority" className="mb-1.5 block text-sm font-medium text-soft">
                  Priority
                </label>
                <select
                  id="request-priority"
                  className={controlClass}
                  aria-invalid={errors.priority ? 'true' : undefined}
                  aria-describedby={errors.priority ? 'request-priority-error' : undefined}
                  {...register('priority', { valueAsNumber: true })}
                >
                  <option value={1}>1 · Urgent</option>
                  <option value={2}>2 · Normal</option>
                  <option value={3}>3 · Low</option>
                </select>
                <FieldError id="request-priority-error" message={errors.priority?.message} />
              </div>

              <div>
                <label htmlFor="request-skill" className="mb-1.5 block text-sm font-medium text-soft">
                  Skill
                </label>
                <select
                  id="request-skill"
                  className={controlClass}
                  aria-invalid={errors.skill ? 'true' : undefined}
                  aria-describedby={errors.skill ? 'request-skill-error' : undefined}
                  {...register('skill')}
                >
                  <option value="api">API</option>
                  <option value="ui">UI</option>
                  <option value="data">Data</option>
                  <option value="security">Security</option>
                </select>
                <FieldError id="request-skill-error" message={errors.skill?.message} />
              </div>

              <div>
                <label htmlFor="request-effort" className="mb-1.5 block text-sm font-medium text-soft">
                  Effort points
                </label>
                <input
                  id="request-effort"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={5}
                  step={1}
                  className={controlClass}
                  aria-invalid={errors.effortPoints ? 'true' : undefined}
                  aria-describedby={cn('request-effort-hint', errors.effortPoints && 'request-effort-error')}
                  {...register('effortPoints', { valueAsNumber: true })}
                />
                <p id="request-effort-hint" className="mt-1.5 text-xs text-muted">
                  1 (small) to 5 (large).
                </p>
                <FieldError id="request-effort-error" message={errors.effortPoints?.message} />
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <DialogClose asChild>
              <Button variant="secondary" disabled={submitting}>
                Cancel
              </Button>
            </DialogClose>
            <Button type="submit" disabled={submitting}>
              {submitting ? (
                <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Plus className="size-4" aria-hidden="true" />
              )}
              {submitting ? 'Adding…' : 'Add request'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
