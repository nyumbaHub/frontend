/**
 * maps.js — NyumbaHub Property Map Controller
 *
 * Reusable Google Maps integration for property locations. Designed to
 * be dropped into any existing NyumbaHub page (listings.html,
 * property-details.html, upload-property.html, favorites.html,
 * airbnb.html, tenant-dashboard.html, landlord-dashboard.html) without
 * that page needing to know Maps internals.
 *
 * ⚠️ GOOGLE MAPS API KEY
 * This file does NOT hard-code a real API key. Look for
 * `GOOGLE_MAPS_API_KEY_PLACEHOLDER` below and replace it with the real
 * key when one is provisioned, or better, inject it server-side / via
 * environment config rather than committing it to source control.
 *
 * If the key is missing or Google Maps fails to load for any reason,
 * every page using this file gets a graceful fallback card instead of
 * a broken blank space or a console full of errors.
 *
 * Everything lives under `window.NyumbaHubMaps` so it can't collide
 * with anything already defined elsewhere in the project.
 */
(function (global) {
  'use strict';

  const GOOGLE_MAPS_API_KEY_PLACEHOLDER = 'YOUR_GOOGLE_MAPS_API_KEY_HERE';
  const DEFAULT_CENTER = { lat: -1.286389, lng: 36.817223 }; // Nairobi, as a sensible default

  let googleMapsLoadPromise = null;
  const activeMapInstances = new Map(); // containerId -> { map, markers: Map<propertyId, marker>, infoWindow }

  /* ═════════════════════════════════════════════════════════════
     GOOGLE MAPS SCRIPT LOADER
  ═════════════════════════════════════════════════════════════ */
  function loadGoogleMapsScript () {
    if (googleMapsLoadPromise) return googleMapsLoadPromise;

    googleMapsLoadPromise = new Promise((resolve, reject) => {
      if (global.google && global.google.maps) { resolve(global.google.maps); return; }

      if (!GOOGLE_MAPS_API_KEY_PLACEHOLDER || GOOGLE_MAPS_API_KEY_PLACEHOLDER === 'YOUR_GOOGLE_MAPS_API_KEY_HERE') {
        reject(new Error('No Google Maps API key configured yet. Replace GOOGLE_MAPS_API_KEY_PLACEHOLDER in maps.js.'));
        return;
      }

      const callbackName = '__nyumbaHubMapsReady';
      global[callbackName] = () => { resolve(global.google.maps); delete global[callbackName]; };

      const script = document.createElement('script');
      script.src = `https://maps.googleapis.com/maps/api/js?key=${GOOGLE_MAPS_API_KEY_PLACEHOLDER}&callback=${callbackName}&libraries=places`;
      script.async = true;
      script.defer = true;
      script.onerror = () => reject(new Error('Google Maps failed to load. Check your connection or API key.'));
      document.head.appendChild(script);
    });

    return googleMapsLoadPromise;
  }

  /* ═════════════════════════════════════════════════════════════
     FALLBACK UI — shown whenever real Google Maps isn't available
  ═════════════════════════════════════════════════════════════ */
  function renderFallback (container, reason) {
    container.innerHTML = `
      <div class="nh-map-fallback" role="img" aria-label="Map preview unavailable">
        <i class="fa-solid fa-map-location-dot"></i>
        <div class="nh-map-fallback__title">Map preview unavailable</div>
        <div class="nh-map-fallback__note">${escapeHTML(reason || 'The interactive map could not be loaded right now.')}</div>
      </div>`;
    if (!document.getElementById('nhMapFallbackStyles')) {
      const style = document.createElement('style');
      style.id = 'nhMapFallbackStyles';
      style.textContent = `
        .nh-map-fallback{height:100%;min-height:200px;border-radius:12px;background:linear-gradient(135deg,#E7E9F2,#C7CEDE);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.5rem;text-align:center;padding:1.4rem;}
        .nh-map-fallback i{font-size:2rem;color:#FF6B00;}
        .nh-map-fallback__title{font-size:.86rem;font-weight:800;color:#081C3A;}
        .nh-map-fallback__note{font-size:.74rem;color:#5b6472;max-width:280px;}
      `;
      document.head.appendChild(style);
    }
  }

  function escapeHTML (str) {
    const div = document.createElement('div');
    div.textContent = str ?? '';
    return div.innerHTML;
  }

  /* ═════════════════════════════════════════════════════════════
     MAP INITIALISATION
  ═════════════════════════════════════════════════════════════ */
  /**
   * @param {string} containerId - id of the element to render the map into
   * @param {object} [options]
   * @param {{lat:number,lng:number}} [options.center]
   * @param {number} [options.zoom]
   * @returns {Promise<object|null>} the Google Maps instance, or null on fallback
   */
  async function initMap (containerId, options = {}) {
    const container = document.getElementById(containerId);
    if (!container) { console.warn(`[NyumbaHubMaps] No element with id "${containerId}" found.`); return null; }

    try {
      const maps = await loadGoogleMapsScript();
      const map = new maps.Map(container, {
        center: options.center || DEFAULT_CENTER,
        zoom: options.zoom || 13,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: true,
      });

      activeMapInstances.set(containerId, { map, markers: new Map(), infoWindow: new maps.InfoWindow() });
      return map;
    } catch (err) {
      console.warn('[NyumbaHubMaps] Falling back to static preview:', err.message);
      renderFallback(container, err.message);
      return null;
    }
  }

  /* ═════════════════════════════════════════════════════════════
     MARKERS
  ═════════════════════════════════════════════════════════════ */
  /**
   * @typedef {object} PropertyMarkerData
   * @property {string} id
   * @property {string} name
   * @property {string} propertyType
   * @property {string|number} price
   * @property {string} location
   * @property {number} lat
   * @property {number} lng
   * @property {string} image
   * @property {boolean} [verified]
   * @property {boolean} [featured]
   */

  /** Adds a single marker for one property and wires its info card + card-highlight sync. */
  function addPropertyMarker (containerId, property) {
    const instance = activeMapInstances.get(containerId);
    if (!instance || !global.google) return null;
    const { map, markers, infoWindow } = instance;

    const marker = new google.maps.Marker({
      position: { lat: property.lat, lng: property.lng },
      map,
      title: property.name,
      icon: property.featured ? markerIcon('#FF6B00') : markerIcon('#081C3A'),
    });

    marker.addListener('click', () => {
      infoWindow.setContent(buildInfoCardHTML(property));
      infoWindow.open(map, marker);
      highlightPropertyCard(property.id);
      document.dispatchEvent(new CustomEvent('nyumbahub:marker-selected', { detail: { propertyId: property.id } }));
    });

    markers.set(property.id, marker);
    return marker;
  }

  /** Adds many markers at once and auto-fits the map bounds to show them all. */
  function addMultipleMarkers (containerId, properties) {
    const instance = activeMapInstances.get(containerId);
    if (!instance || !global.google) return [];

    const added = properties.filter(p => p.lat && p.lng).map(p => addPropertyMarker(containerId, p));

    if (added.length) {
      const bounds = new google.maps.LatLngBounds();
      added.forEach(m => m && bounds.extend(m.getPosition()));
      instance.map.fitBounds(bounds);
    }
    return added;
  }

  function markerIcon (fillColor) {
    return {
      path: 'M12 2C8.1 2 5 5.1 5 9c0 5.2 7 13 7 13s7-7.8 7-13c0-3.9-3.1-7-7-7z',
      fillColor, fillOpacity: 1, strokeColor: '#fff', strokeWeight: 2,
      scale: 1.6, anchor: new google.maps.Point(12, 22),
    };
  }

  /** Highlights the marker that corresponds to a selected property card. */
  function highlightMarker (containerId, propertyId) {
    const instance = activeMapInstances.get(containerId);
    if (!instance) return;
    instance.markers.forEach((marker, id) => {
      marker.setAnimation(id === propertyId ? google.maps.Animation.BOUNCE : null);
    });
    setTimeout(() => instance.markers.get(propertyId)?.setAnimation(null), 1400);
  }

  /** Highlights the property card that corresponds to a selected marker. Pages should style `.nh-card--map-active`. */
  function highlightPropertyCard (propertyId) {
    document.querySelectorAll('[data-property-card]').forEach(card => {
      card.classList.toggle('nh-card--map-active', card.dataset.propertyCard === String(propertyId));
    });
  }

  function buildInfoCardHTML (property) {
    const price = window.NyumbaHubApp ? window.NyumbaHubApp.PropertyUtils.formatPrice(property.price) : `KSh ${property.price}`;
    const verifiedBadge = property.verified ? '<span class="nh-map-info__badge"><i class="fa-solid fa-circle-check"></i> Verified</span>' : '';
    return `
      <div class="nh-map-info">
        <img src="${escapeHTML(property.image || 'images/property-placeholder.jpg')}" alt="${escapeHTML(property.name)}">
        <div class="nh-map-info__body">
          <div class="nh-map-info__title">${escapeHTML(property.name)}</div>
          <div class="nh-map-info__loc">${escapeHTML(property.location || '')}</div>
          <div class="nh-map-info__row">${verifiedBadge}<span class="nh-map-info__type">${escapeHTML(property.propertyType || '')}</span></div>
          <div class="nh-map-info__price">${price}</div>
          <div class="nh-map-info__actions">
            <a href="property-details.html?id=${encodeURIComponent(property.id)}" class="nh-map-info__btn nh-map-info__btn--primary">View Property</a>
            <button type="button" class="nh-map-info__btn" data-favorite-toggle='${escapeHTML(JSON.stringify({ id: property.id, title: property.name, price: property.price, location: property.location, image: property.image }))}'>Save</button>
          </div>
        </div>
      </div>`;
  }

  /* ═════════════════════════════════════════════════════════════
     USER LOCATION
  ═════════════════════════════════════════════════════════════ */
  function getUserLocation () {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) { reject(new Error('Geolocation is not supported on this device.')); return; }
      navigator.geolocation.getCurrentPosition(
        pos => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        err => reject(new Error('Could not access your location: ' + err.message)),
        { timeout: 8000 }
      );
    });
  }

  function showUserLocation (containerId) {
    return getUserLocation().then(coords => {
      const instance = activeMapInstances.get(containerId);
      if (!instance || !global.google) return coords;
      new google.maps.Marker({
        position: coords, map: instance.map, title: 'Your location',
        icon: { path: google.maps.SymbolPath.CIRCLE, scale: 8, fillColor: '#2563EB', fillOpacity: 1, strokeColor: '#fff', strokeWeight: 2 },
      });
      instance.map.panTo(coords);
      return coords;
    });
  }

  /* ═════════════════════════════════════════════════════════════
     DISTANCE
  ═════════════════════════════════════════════════════════════ */
  /** Haversine formula — no API key or network call required. */
  function calculateDistanceKm (lat1, lng1, lat2, lng2) {
    const R = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
    return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
  }
  function toRad (deg) { return deg * (Math.PI / 180); }

  /** Formats a distance in km into a friendly label: "500 m away", "1.2 km away". */
  function formatDistance (km) {
    if (km == null || Number.isNaN(km)) return '';
    if (km < 1) return `${Math.round(km * 1000)} m away`;
    return `${km.toFixed(1)} km away`;
  }

  /** Filters a property list down to those within a given radius (km) of a center point. */
  function filterByRadius (properties, center, radiusKm) {
    return properties
      .map(p => ({ ...p, distanceKm: calculateDistanceKm(center.lat, center.lng, p.lat, p.lng) }))
      .filter(p => p.distanceKm <= radiusKm)
      .sort((a, b) => a.distanceKm - b.distanceKm);
  }

  const RADIUS_OPTIONS_KM = [0.5, 1, 2, 5, 10]; // 500m, 1km, 2km, 5km, 10km

  /* ═════════════════════════════════════════════════════════════
     LOCATION SEARCH
     Supports counties, towns, estates, streets, universities and
     landmarks. Uses Google's Geocoding service when available; falls
     back to a friendly message when Maps hasn't loaded.
  ═════════════════════════════════════════════════════════════ */
  const KNOWN_KENYAN_LOCATIONS = ['Maseno', 'Kisumu', 'Nairobi', 'Mombasa', 'Nakuru', 'Kakamega', 'Kiambu', 'Eldoret', 'Machakos', 'Kajiado'];

  async function searchByLocation (query) {
    if (!query) return null;
    try {
      const maps = await loadGoogleMapsScript();
      const geocoder = new maps.Geocoder();
      return new Promise((resolve, reject) => {
        geocoder.geocode({ address: `${query}, Kenya` }, (results, status) => {
          if (status === 'OK' && results[0]) {
            const loc = results[0].geometry.location;
            resolve({ lat: loc.lat(), lng: loc.lng(), formattedAddress: results[0].formatted_address });
          } else {
            reject(new Error(`Could not find a location matching "${query}".`));
          }
        });
      });
    } catch (err) {
      console.warn('[NyumbaHubMaps] Location search unavailable:', err.message);
      throw err;
    }
  }

  /** Simple client-side suggestion helper for a search box, no network call needed. */
  function suggestLocations (partialQuery) {
    const q = (partialQuery || '').toLowerCase();
    if (!q) return [];
    return KNOWN_KENYAN_LOCATIONS.filter(loc => loc.toLowerCase().includes(q));
  }

  /* ═════════════════════════════════════════════════════════════
     CARD ↔ MARKER INTERACTION
     Pages should give each property card `data-property-card="ID"` and
     call this once after rendering their cards + map.
  ═════════════════════════════════════════════════════════════ */
  function bindCardMapSync (containerId) {
    document.addEventListener('click', e => {
      const card = e.target.closest('[data-property-card]');
      if (!card) return;
      highlightMarker(containerId, card.dataset.propertyCard);
      highlightPropertyCard(card.dataset.propertyCard);
    });
  }

  /* ═════════════════════════════════════════════════════════════
     CLEANUP
  ═════════════════════════════════════════════════════════════ */
  function destroyMap (containerId) {
    const instance = activeMapInstances.get(containerId);
    if (!instance) return;
    instance.markers.forEach(m => m.setMap(null));
    activeMapInstances.delete(containerId);
  }

  /* ═════════════════════════════════════════════════════════════
     PUBLIC NAMESPACE
  ═════════════════════════════════════════════════════════════ */
  global.NyumbaHubMaps = {
    initMap,
    addPropertyMarker, addMultipleMarkers,
    highlightMarker, highlightPropertyCard, bindCardMapSync,
    getUserLocation, showUserLocation,
    calculateDistanceKm, formatDistance, filterByRadius, RADIUS_OPTIONS_KM,
    searchByLocation, suggestLocations,
    destroyMap,
  };

})(window);