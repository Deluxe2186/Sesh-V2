'use client';

import { useEffect, useState } from 'react';
import SpotMapPicker from '@/components/SpotMapPicker';
import {
  Form,
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormDescription,
  FormMessage,
} from '@/components/ui/form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { z } from 'zod';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

const areas = [
  'Yaba',
  'Surulere',
  'Ikeja',
  'Lekki',
  'Victoria Island',
  'Ikoyi',
  'Ajah',
  'Ikorodu',
  'Maryland',
  'Ogba',
  'Alapere',
  'Lagos Island',
  'Other',
] as const;

const surfaces = ['Smooth', 'Average', 'Rough'] as const;
const shelters = ['Open', 'Partly covered', 'Covered'] as const;
const securityLevels = ['Low', 'Medium', 'High'] as const;

const chipClass = (selected: boolean) =>
  cn(
    'inline-flex min-h-[44px] items-center rounded-full px-4 text-sm font-semibold transition-colors',
    selected ? 'bg-foreground text-background' : 'bg-secondary text-foreground hover:bg-foreground/15'
  );

const step1Schema = z.object({
  name: z.string().min(2, 'Spot name must be at least 2 characters'),
  area: z.string().min(1, 'Please select an area'),
  howToFind: z.string().min(5, 'Please provide directions (at least 5 characters)'),
  description: z
    .string()
    .min(10, 'Description must be at least 10 characters')
    .max(500, 'Keep the description under 500 characters'),
  surface: z.enum(surfaces),
  shelter: z.enum(shelters),
  bestTime: z.string().min(2, 'Please specify the best time to skate'),
  securityLevel: z.enum(securityLevels),
  securityNote: z.string().optional(),
  lat: z.number().nullable(),
  lng: z.number().nullable(),
  approximateLocation: z.boolean(),
});

type Step1Data = z.infer<typeof step1Schema>;

interface Step1BasicsProps {
  formData: Step1Data;
  onChange: (data: Partial<Step1Data>) => void;
  onNext: () => void;
  disabled?: boolean;
}

export default function Step1Basics({
  formData,
  onChange,
  onNext,
  disabled = false,
}: Step1BasicsProps) {
  const form = useForm<Step1Data>({
    resolver: zodResolver(step1Schema),
    defaultValues: formData,
    mode: 'onChange',
  });
  const [selectedDays, setSelectedDays] = useState<string[]>([]);
  const [selectedTimes, setSelectedTimes] = useState<string[]>([]);

  useEffect(() => {
    const parts = [
      selectedDays.join(', '),
      selectedTimes.join(', '),
    ].filter(Boolean);
    if (selectedDays.length || selectedTimes.length) {
      form.setValue('bestTime', parts.join(' - '), { shouldValidate: true });
    }
  }, [selectedDays, selectedTimes, form]);

  // Sync form changes to parent
  useEffect(() => {
    const subscription = form.watch((value) => {
      onChange(value);
    });
    return () => subscription.unsubscribe();
  }, [form, onChange]);

  // Validate lat/lng are set
  const hasLocation = formData.lat !== null && formData.lng !== null;

  const handleSubmit = () => {
    form.trigger().then((isValid) => {
      if (isValid && hasLocation) {
        onNext();
      }
    });
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-7">
        {/* Spot Name */}
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-[15px] font-semibold text-foreground">Spot name</FormLabel>
              <FormControl>
                <Input
                  placeholder="e.g. Stadium, Church Street, Waf Skatepark"
                  {...field}
                  disabled={disabled}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Area */}
        <FormField
          control={form.control}
          name="area"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-[15px] font-semibold text-foreground">Area</FormLabel>
              <FormControl>
                <Select
                  onValueChange={field.onChange}
                  defaultValue={field.value}
                  disabled={disabled}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select area" />
                  </SelectTrigger>
                  <SelectContent>
                    {areas.map((area) => (
                      <SelectItem key={area} value={area}>
                        {area}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* How to find it */}
        <FormField
          control={form.control}
          name="howToFind"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-[15px] font-semibold text-foreground">How to find it</FormLabel>
              <FormControl>
                <Input
                  placeholder="e.g. Behind the train station, near Gate C"
                  {...field}
                  disabled={disabled}
                />
              </FormControl>
              <FormDescription>
                Short landmark or directions to help others find the spot
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Description: a short paragraph. Obstacles are collected in step 2. */}
        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-[15px] font-semibold text-foreground">Description</FormLabel>
              <FormControl>
                <Textarea
                  placeholder="Describe the spot: vibe, surface details, anything else skaters should know..."
                  rows={4}
                  maxLength={500}
                  {...field}
                  disabled={disabled}
                />
              </FormControl>
              <FormDescription>
                A short paragraph in your own words. You will pick the obstacles on the next step.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Surface & Shelter */}
        <div className="grid gap-4 md:grid-cols-2">
          <FormField
            control={form.control}
            name="surface"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-[15px] font-semibold text-foreground">Surface quality</FormLabel>
                <FormControl>
                  <Select
                    onValueChange={field.onChange}
                    defaultValue={field.value}
                    disabled={disabled}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select surface" />
                    </SelectTrigger>
                    <SelectContent>
                      {surfaces.map((s) => (
                        <SelectItem key={s} value={s}>
                          {s}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="shelter"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-[15px] font-semibold text-foreground">Shelter</FormLabel>
                <FormControl>
                  <Select
                    onValueChange={field.onChange}
                    defaultValue={field.value}
                    disabled={disabled}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select shelter" />
                    </SelectTrigger>
                    <SelectContent>
                      {shelters.map((s) => (
                        <SelectItem key={s} value={s}>
                          {s}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        {/* Best Time with day/time buttons */}
        <FormField
          control={form.control}
          name="bestTime"
          render={({ field }) => {
            const toggleDay = (day: string) => {
              if (selectedDays.includes(day)) {
                setSelectedDays(selectedDays.filter((d) => d !== day));
              } else {
                setSelectedDays([...selectedDays, day]);
              }
            };

            const toggleTime = (time: string) => {
              if (selectedTimes.includes(time)) {
                setSelectedTimes(selectedTimes.filter((t) => t !== time));
              } else {
                setSelectedTimes([...selectedTimes, time]);
              }
            };

            return (
              <FormItem>
                <FormLabel className="text-[15px] font-semibold text-foreground">Best time to skate</FormLabel>
                <FormControl>
                  <div className="space-y-3">
                    {/* Day buttons */}
                    <div className="space-y-2">
                      <p className="text-sm text-muted">Days</p>
                      <div className="flex flex-wrap gap-2" role="group" aria-label="Days">
                        {['Weekdays', 'Weekends', 'Both'].map((day) => {
                          const isSelected = selectedDays.includes(day);
                          return (
                            <button
                              key={day}
                              type="button"
                              onClick={() => toggleDay(day)}
                              disabled={disabled}
                              className={chipClass(isSelected)}
                              aria-pressed={isSelected}
                            >
                              {day}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Time of day buttons */}
                    <div className="space-y-2">
                      <p className="text-sm text-muted">Time of day</p>
                      <div className="flex flex-wrap gap-2" role="group" aria-label="Time of day">
                        {['Morning', 'Noon', 'Night'].map((time) => {
                          const isSelected = selectedTimes.includes(time);
                          return (
                            <button
                              key={time}
                              type="button"
                              onClick={() => toggleTime(time)}
                              disabled={disabled}
                              className={chipClass(isSelected)}
                              aria-pressed={isSelected}
                            >
                              {time}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Optional free-form input for additional details */}
                    <Input
                      placeholder="Or type it, e.g. weekday evenings after 5pm"
                      value={field.value}
                      onChange={(e) => field.onChange(e.target.value)}
                      disabled={disabled}
                    />
                  </div>
                </FormControl>
                <FormDescription>
                  Tap to fill this in, or write your own.
                </FormDescription>
                <FormMessage />
              </FormItem>
            );
          }}
        />

        {/* Security Level & Note */}
        <FormField
          control={form.control}
          name="securityLevel"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-[15px] font-semibold text-foreground">Security and disturbance</FormLabel>
              <FormControl>
                <Select
                  onValueChange={field.onChange}
                  defaultValue={field.value}
                  disabled={disabled}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select security level" />
                  </SelectTrigger>
                  <SelectContent>
                    {securityLevels.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="securityNote"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-[15px] font-semibold text-foreground">Security note</FormLabel>
              <FormControl>
                <Textarea
                  placeholder="e.g. Guards usually ask us to leave after 6pm. Private security patrols after 10pm."
                  rows={2}
                  {...field}
                  disabled={disabled}
                />
              </FormControl>
              <FormDescription>
                Details about security, guards, or any disturbances skaters should know
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Map */}
        <div className="space-y-3">
          <div>
            <FormLabel className="text-[15px] font-semibold text-foreground">Location</FormLabel>
          </div>
          <Controller
            control={form.control}
            name="lat"
            render={({ field }) => (
              <Controller
                control={form.control}
                name="lng"
                render={({ field: lngField }) => (
                  <Controller
                    control={form.control}
                    name="approximateLocation"
                    render={({ field: approxField }) => (
                      <SpotMapPicker
                        lat={field.value}
                        lng={lngField.value}
                        onChange={(lat, lng) => {
                          field.onChange(lat);
                          lngField.onChange(lng);
                        }}
                        approximate={approxField.value}
                        onApproximateChange={approxField.onChange}
                        disabled={disabled}
                        height="320px"
                      />
                    )}
                  />
                )}
              />
            )}
          />
          {!hasLocation && (
            <p className="text-[15px] font-medium">Tap the map to drop a pin where the spot is.</p>
          )}
        </div>

        {/* Next Button */}
        <div className="flex justify-end pt-4">
          <Button type="button" size="lg" onClick={handleSubmit} disabled={disabled || !hasLocation}>
            Next: obstacles
          </Button>
        </div>
      </form>
    </Form>
  );
}