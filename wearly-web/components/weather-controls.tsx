'use client';
import { CloudSun } from 'lucide-react';
import { useState } from 'react';
import type { WeatherContext } from '@/lib/types';
export function WeatherControls({
  value,
  onChange,
}: {
  value?: WeatherContext;
  onChange: (weather?: WeatherContext) => void;
}) {
  const [city, setCity] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function load(latitude: number, longitude: number, location: string) {
    const response = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,precipitation,relative_humidity_2m&forecast_days=1`,
      { signal: AbortSignal.timeout(10000) },
    );
    if (!response.ok)
      throw new Error('Weather is unavailable. Try again later.');
    const data = await response.json();
    if (typeof data.current?.temperature_2m !== 'number')
      throw new Error('No current weather for this location.');
    onChange({
      temperature: data.current.temperature_2m,
      humidity: data.current.relative_humidity_2m,
      rain: data.current.precipitation > 0,
      location,
      fetchedAt: new Date().toISOString(),
      indoors: value?.indoors ?? false,
    });
  }
  async function lookup() {
    setBusy(true);
    setError('');
    try {
      const response = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city.trim())}&count=1&language=en&format=json`,
        { signal: AbortSignal.timeout(10000) },
      );
      if (!response.ok) throw new Error('City lookup is unavailable.');
      const result = (await response.json()).results?.[0];
      if (!result) throw new Error('City not found. Try a nearby city.');
      await load(
        result.latitude,
        result.longitude,
        `${result.name}, ${result.country_code}`,
      );
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Could not load weather.',
      );
    } finally {
      setBusy(false);
    }
  }
  function locate() {
    if (!navigator.geolocation) {
      setError('Location is not supported. Search for a city instead.');
      return;
    }
    setBusy(true);
    setError('');
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          await load(
            position.coords.latitude,
            position.coords.longitude,
            'Current location',
          );
        } catch (cause) {
          setError(
            cause instanceof Error ? cause.message : 'Could not load weather.',
          );
        } finally {
          setBusy(false);
        }
      },
      () => {
        setError('Location permission unavailable. Search for a city instead.');
        setBusy(false);
      },
      { timeout: 10000, maximumAge: 600000 },
    );
  }
  return (
    <details className="feature-details">
      <summary>
        <CloudSun size={18} /> Weather-aware styling{' '}
        <span>{value ? `${Math.round(value.temperature)}°C` : 'Optional'}</span>
      </summary>
      <p className="helper-text">
        Current conditions, not an event forecast. Location is requested only
        when you choose it. City searches go to Open-Meteo.
      </p>
      <div className="inline-controls">
        <input
          aria-label="Weather city"
          value={city}
          onChange={(event) => setCity(event.target.value)}
          placeholder="City, e.g. Lagos"
        />
        <button
          type="button"
          className="button button-light"
          disabled={busy || !city.trim()}
          onClick={lookup}
        >
          {busy ? 'Loading…' : 'Find'}
        </button>
      </div>
      <button className="text-action" disabled={busy} onClick={locate}>
        Use my location
      </button>
      {value && (
        <div className="weather-summary">
          <strong>
            {value.location} · {Math.round(value.temperature)}°C ·{' '}
            {value.rain ? 'Raining' : 'Dry'}
          </strong>
          <small>
            Updated{' '}
            {new Date(value.fetchedAt).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </small>
          <label className="check-field">
            <input
              type="checkbox"
              checked={value.indoors ?? false}
              onChange={(event) =>
                onChange({ ...value, indoors: event.target.checked })
              }
            />{' '}
            Mostly indoors / air-conditioned
          </label>
          <button className="text-action" onClick={() => onChange(undefined)}>
            Remove weather
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="auth-error">
          {error}
        </p>
      )}
      <a
        className="helper-text"
        href="https://open-meteo.com/"
        target="_blank"
        rel="noreferrer"
      >
        Weather by Open-Meteo
      </a>
    </details>
  );
}
