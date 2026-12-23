'use client';

import L from 'leaflet';
import { useCallback, useEffect, useRef, useState } from 'react';

interface MapLocationControlProps {
	map: L.Map | null;
	onLocateMe?: (lat: number, lng: number) => void;
}

interface Fix {
	lat: number;
	lng: number;
	/** Radius in metres the device is 68% sure you are inside. */
	accuracy: number;
	at: number;
}

// Blue is what every map uses for "you", and it can't be mistaken for a live spot.
const YOU = '#2F6BFF';
/** How long the marker takes to glide to a new reading. */
const GLIDE_MS = 600;
/** A worse reading than this replaces a better one only once the better one is this old. */
const KEEP_BETTER_FIX_MS = 15000;

/**
 * Keeps a reading that is clearly worse than the one we have from making the
 * dot jump, e.g. a cell-tower fix arriving after a GPS one.
 */
function shouldAccept(next: Fix, current: Fix | null): boolean {
	if (!current) return true;
	if (next.accuracy <= current.accuracy * 1.5) return true;
	return next.at - current.at > KEEP_BETTER_FIX_MS;
}

function messageFor(error: GeolocationPositionError): string {
	if (error.code === error.PERMISSION_DENIED) {
		return 'Location access was denied. Please enable it in your browser settings.';
	}
	if (error.code === error.POSITION_UNAVAILABLE) return 'Location information is unavailable';
	if (error.code === error.TIMEOUT) return 'Location request timed out';
	return 'Unable to retrieve your location';
}

export default function MapLocationControl({ map, onLocateMe }: MapLocationControlProps) {
	const markerRef = useRef<L.Marker | null>(null);
	const circleRef = useRef<L.Circle | null>(null);
	const fixRef = useRef<Fix | null>(null);
	const watchIdRef = useRef<number | null>(null);
	const glideRef = useRef<number | null>(null);
	/** While true, the map keeps the dot centred. Dragging the map turns it off. */
	const followRef = useRef(false);
	/** Set by a tap on the button; the next fix centres the map and reports it. */
	const pendingLocateRef = useRef(false);
	const wantWatchRef = useRef(false);
	const onLocateMeRef = useRef(onLocateMe);
	onLocateMeRef.current = onLocateMe;

	const [locating, setLocating] = useState(false);
	const [hasLocation, setHasLocation] = useState(false);
	const [locateError, setLocateError] = useState<string | null>(null);

	const drawFix = useCallback(
		(fix: Fix) => {
			// A fix can arrive just after the map was taken down, and Leaflet then
			// has no pane left to draw the dot in.
			if (!map || !map.getPane('markerPane')) return;
			const target = L.latLng(fix.lat, fix.lng);

			if (!markerRef.current) {
				const icon = L.divIcon({
					className: 'sesh-user-marker',
					html: `<span style="display:block;width:18px;height:18px;border-radius:50%;background:${YOU};border:3px solid #FFFFFF;box-shadow:0 0 0 5px rgba(47,107,255,0.22),0 2px 8px rgba(0,0,0,0.3);"></span>`,
					iconSize: [18, 18],
					iconAnchor: [9, 9],
				});
				circleRef.current = L.circle(target, {
					radius: fix.accuracy,
					color: YOU,
					weight: 1,
					opacity: 0.5,
					fillColor: YOU,
					fillOpacity: 0.12,
					interactive: false,
				}).addTo(map);
				markerRef.current = L.marker(target, {
					icon,
					title: 'Your current location',
					keyboard: false,
					zIndexOffset: 1000,
				}).addTo(map);
				return;
			}

			// Glide from where the dot is to the new reading instead of jumping.
			if (glideRef.current !== null) cancelAnimationFrame(glideRef.current);
			const from = markerRef.current.getLatLng();
			const fromRadius = circleRef.current?.getRadius() ?? fix.accuracy;
			const start = performance.now();
			const step = (now: number) => {
				const t = Math.min(1, (now - start) / GLIDE_MS);
				const k = 1 - Math.pow(1 - t, 3);
				const pos = L.latLng(from.lat + (target.lat - from.lat) * k, from.lng + (target.lng - from.lng) * k);
				markerRef.current?.setLatLng(pos);
				circleRef.current?.setLatLng(pos);
				circleRef.current?.setRadius(fromRadius + (fix.accuracy - fromRadius) * k);
				glideRef.current = t < 1 ? requestAnimationFrame(step) : null;
			};
			glideRef.current = requestAnimationFrame(step);
		},
		[map]
	);

	const handleFix = useCallback(
		(position: GeolocationPosition) => {
			const fix: Fix = {
				lat: position.coords.latitude,
				lng: position.coords.longitude,
				accuracy: position.coords.accuracy,
				at: position.timestamp || Date.now(),
			};
			if (!shouldAccept(fix, fixRef.current)) return;
			fixRef.current = fix;
			setHasLocation(true);
			setLocateError(null);
			drawFix(fix);

			if (!map) return;
			if (pendingLocateRef.current) {
				pendingLocateRef.current = false;
				setLocating(false);
				map.whenReady(() => map.setView([fix.lat, fix.lng], Math.max(map.getZoom(), 16), { animate: true }));
				onLocateMeRef.current?.(fix.lat, fix.lng);
			} else if (followRef.current) {
				map.panTo([fix.lat, fix.lng], { animate: true });
			}
		},
		[drawFix, map]
	);

	const handleError = useCallback((error: GeolocationPositionError) => {
		// A failed reading while we already show a dot is not worth an alert.
		if (pendingLocateRef.current || !fixRef.current) {
			setLocateError(messageFor(error));
		}
		pendingLocateRef.current = false;
		setLocating(false);
		if (error.code === error.PERMISSION_DENIED) stopWatch();
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	function stopWatch() {
		if (watchIdRef.current !== null && typeof navigator !== 'undefined') {
			navigator.geolocation.clearWatch(watchIdRef.current);
		}
		watchIdRef.current = null;
	}

	const startWatch = useCallback(() => {
		if (watchIdRef.current !== null || !navigator.geolocation) return;
		wantWatchRef.current = true;
		watchIdRef.current = navigator.geolocation.watchPosition(handleFix, handleError, {
			enableHighAccuracy: true,
			maximumAge: 0,
			timeout: 20000,
		});
	}, [handleFix, handleError]);

	// If location is already allowed, show the dot straight away, without
	// asking and without moving the map.
	useEffect(() => {
		if (!map || typeof navigator === 'undefined' || !navigator.permissions?.query) return;
		let cancelled = false;
		navigator.permissions
			.query({ name: 'geolocation' as PermissionName })
			.then((status) => {
				if (!cancelled && status.state === 'granted') startWatch();
			})
			.catch(() => {
				// Some browsers cannot query geolocation; the button still works.
			});
		return () => {
			cancelled = true;
		};
	}, [map, startWatch]);

	// Stop following as soon as the user moves the map themselves.
	useEffect(() => {
		if (!map) return;
		const stopFollowing = () => {
			followRef.current = false;
		};
		map.on('dragstart', stopFollowing);
		return () => {
			map.off('dragstart', stopFollowing);
		};
	}, [map]);

	// Pause GPS while the tab is hidden to save battery; resume on return.
	useEffect(() => {
		const onVisibility = () => {
			if (document.hidden) stopWatch();
			else if (wantWatchRef.current) startWatch();
		};
		document.addEventListener('visibilitychange', onVisibility);
		return () => document.removeEventListener('visibilitychange', onVisibility);
	}, [startWatch]);

	// Clean up when the map goes away.
	useEffect(() => {
		return () => {
			stopWatch();
			if (glideRef.current !== null) cancelAnimationFrame(glideRef.current);
			markerRef.current?.remove();
			circleRef.current?.remove();
			markerRef.current = null;
			circleRef.current = null;
		};
	}, [map]);

	function handleLocateMe() {
		if (!map) return;
		if (!navigator.geolocation) {
			setLocateError('Geolocation is not supported by your browser');
			return;
		}
		setLocateError(null);
		followRef.current = true;

		// Already tracking with a recent reading: just recentre on it.
		const fix = fixRef.current;
		if (fix && watchIdRef.current !== null && Date.now() - fix.at < 30000) {
			map.setView([fix.lat, fix.lng], Math.max(map.getZoom(), 16), { animate: true });
			onLocateMe?.(fix.lat, fix.lng);
			return;
		}

		pendingLocateRef.current = true;
		setLocating(true);
		// A quick, rough reading first so the dot appears fast; the GPS watch
		// below then sharpens it.
		navigator.geolocation.getCurrentPosition(handleFix, () => {}, {
			enableHighAccuracy: false,
			maximumAge: 60000,
			timeout: 4000,
		});
		startWatch();
	}

	return (
		<>
			<button
				type="button"
				onClick={handleLocateMe}
				disabled={locating || !map}
				className="map-locate absolute bottom-4 right-4 z-[1000] inline-flex h-[46px] min-w-[46px] items-center justify-center gap-2 rounded-full border bg-surface text-sm font-medium text-foreground shadow-md transition-colors hover:bg-secondary disabled:opacity-60 lg:px-4"
				aria-label={hasLocation ? 'Recenter to my location' : 'Show my location'}
			>
				{locating ? (
					<svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" aria-hidden="true">
						<circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" fill="none" />
						<path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
					</svg>
				) : (
					<>
						<svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2" aria-hidden="true">
							<circle cx="12" cy="12" r="3" />
							<path d="M12 2v2M12 20v2M2 12h2M20 12h2" />
						</svg>
						<span className="hidden lg:inline">My location</span>
					</>
				)}
			</button>
			{locateError && (
				<div className="map-locate absolute bottom-4 left-4 right-16 z-[1000]">
					<div role="status" className="mx-auto max-w-xs rounded-[14px] bg-destructive p-3 text-center text-sm text-destructive-foreground shadow-lg">
						{locateError}
					</div>
				</div>
			)}
		</>
	);
}
