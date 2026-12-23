'use client';

import { useEffect } from 'react';
import { X } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import SpotLine from '@/components/line/SpotLine';
import ObstaclePicker, { ALL_OBSTACLES } from '@/components/line/ObstaclePicker';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { Form, FormField, FormItem, FormDescription, FormMessage } from '@/components/ui/form';

const step2Schema = z.object({
  obstacles: z.array(z.string()).min(1, 'Select at least one obstacle'),
  customObstacle: z.string().optional(),
});

type Step2Data = z.infer<typeof step2Schema>;

interface Step2ObstaclesProps {
  formData: Step2Data;
  onChange: (data: Partial<Step2Data>) => void;
  onBack: () => void;
  onNext: () => void;
  disabled?: boolean;
}

export default function Step2Obstacles({
  formData,
  onChange,
  onBack,
  onNext,
  disabled = false,
}: Step2ObstaclesProps) {
  const form = useForm<Step2Data>({
    resolver: zodResolver(step2Schema),
    defaultValues: formData,
    mode: 'onChange',
  });

  // Sync form changes to parent, the same way Step 1 does. This was defined as
  // an unused onChangeProxy, so picked obstacles never reached the wizard and
  // submitting always failed with "At least one obstacle is required".
  useEffect(() => {
    const subscription = form.watch((value) => {
      onChange(value as Step2Data);
    });
    return () => subscription.unsubscribe();
  }, [form, onChange]);

  const obstacles = form.watch('obstacles');
  const custom = (form.watch('customObstacle') ?? '').trim();

  function setObstacles(next: string[]) {
    form.setValue('obstacles', next, { shouldValidate: true, shouldDirty: true });
  }

  function addCustom() {
    if (!custom) return;
    if (!obstacles.includes(custom)) setObstacles([...obstacles, custom]);
    form.setValue('customObstacle', '', { shouldValidate: true });
  }

  const ownObstacles = obstacles.filter((o) => !(ALL_OBSTACLES as string[]).includes(o));

  return (
    <Form {...form}>
      <form className="space-y-8" onSubmit={(e) => e.preventDefault()}>
        {/* The spot draws itself as obstacles are picked, in the order picked. */}
        <SpotLine
          obstacles={obstacles}
          className={cn('-mx-4 transition-opacity sm:mx-0', obstacles.length === 0 && 'opacity-40')}
        />

        <FormField
          control={form.control}
          name="obstacles"
          render={() => (
            <FormItem className="space-y-4">
              <div>
                <h2 id="obstacles-heading" className="font-display text-xl font-bold">
                  What can you skate there?
                </h2>
                <FormDescription className="mt-1 text-[15px]">
                  Pick everything it has. The drawing above is how the spot will look on Sesh.
                </FormDescription>
              </div>

              <fieldset disabled={disabled} className="min-w-0">
                <ObstaclePicker
                  labelledBy="obstacles-heading"
                  value={obstacles}
                  onToggle={(o) =>
                    setObstacles(
                      obstacles.includes(o) ? obstacles.filter((x) => x !== o) : [...obstacles, o]
                    )
                  }
                />
              </fieldset>

              <div>
                <label htmlFor="custom-obstacle" className="text-[15px] font-semibold">
                  Anything else?
                </label>
                <div className="mt-2 flex gap-2">
                  <Input
                    id="custom-obstacle"
                    placeholder="e.g. Hubba, quarter pipe, pole jam"
                    {...form.register('customObstacle')}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addCustom();
                      }
                    }}
                    disabled={disabled}
                    className="flex-1"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={addCustom}
                    disabled={disabled || !custom}
                    className="min-h-[48px]"
                  >
                    Add
                  </Button>
                </div>
                {ownObstacles.length > 0 && (
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {ownObstacles.map((o) => (
                      <li key={o}>
                        <button
                          type="button"
                          onClick={() => setObstacles(obstacles.filter((x) => x !== o))}
                          aria-label={`Remove ${o}`}
                          className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-foreground pl-4 pr-3 text-sm font-semibold text-background"
                        >
                          {o}
                          <X className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <FormMessage />
            </FormItem>
          )}
        />

        <div className="flex justify-between pt-2">
          <Button type="button" variant="ghost" onClick={onBack} disabled={disabled}>
            Back
          </Button>
          <Button
            type="button"
            size="lg"
            onClick={() => {
              form.trigger().then((isValid) => {
                if (isValid) onNext();
              });
            }}
            disabled={disabled}
          >
            Next: photos
          </Button>
        </div>
      </form>
    </Form>
  );
}
