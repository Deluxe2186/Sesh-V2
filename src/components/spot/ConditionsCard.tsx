'use client';

import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import SpotSection from '@/components/spot/SpotSection';
import { useSettings } from '@/lib/settings';
import {
  fetchWeather,
  judgeSurface,
  type WeatherResult,
} from '@/lib/weather';
import type { Spot } from '@/types';

type State =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'idle' }
  | { status: 'ok'; data: WeatherResult };

export default function ConditionsCard({ spot }: { spot: Spot }) {
  const { settings, ready } = useSettings();
  const [state, setState] = useState<State>({ status: 'loading' });

  const load = useCallback(async () => {
    setState({ status: 'loading' });
    try {
      const data = await fetchWeather(spot.lat, spot.lng, spot.id);
      setState({ status: 'ok', data });
    } catch {
      setState({ status: 'error' });
    }
  }, [spot.lat, spot.lng, spot.id]);

  useEffect(() => {
    // Wait until saved settings are loaded so low data mode is respected
    // before any weather request is made.
    if (!ready) return;
    if (settings.lowDataMode) {
      setState({ status: 'idle' });
      return;
    }
    load();
  }, [load, ready, settings.lowDataMode]);

  const surface =
    state.status === 'ok'
      ? judgeSurface(state.data, spot.shelter)
      : null;

  return (
    <SpotSection title="Conditions now">
      {state.status === 'idle' && settings.lowDataMode && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[15px] text-muted">Weather is not loaded in low data mode.</p>
          <Button variant="outline" onClick={load}>
            Load weather
          </Button>
        </div>
      )}

      {state.status === 'loading' && (
        <div className="flex flex-col gap-3" role="status" aria-label="Loading the weather">
          <div className="shimmer h-7 w-56 rounded-[8px]" />
          <div className="shimmer h-5 w-40 rounded-[8px]" />
        </div>
      )}

      {state.status === 'error' && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[15px] text-muted">The weather could not be loaded.</p>
          <Button variant="outline" onClick={load}>
            Try again
          </Button>
        </div>
      )}

      {state.status === 'ok' && surface && (
        <>
          {/* The answer first: can you skate it? The readings back it up. */}
          <p className="font-display text-2xl font-bold leading-snug">{surface}</p>
          <p className="mt-1 text-[15px] text-muted">
            {state.data.temperature}°C, {state.data.description.toLowerCase()}.{' '}
            {state.data.rainChanceNext3h}% chance of rain in the next 3 hours.
          </p>
        </>
      )}
    </SpotSection>
  );
}
