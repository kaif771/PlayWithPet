import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { WebView, WebViewMessageEvent } from 'react-native-webview';

import { AppButton } from '@/components/common/AppButton';
import { Palette } from '@/constants/colors';
import { Radius, Spacing, Typography } from '@/constants/spacing';
import { formatDistanceLabel } from '@/services/serviceDiscoveryCore';
import type { Coordinates, ServiceProvider } from '@/types';

interface ProviderMapViewProps {
  providers: ServiceProvider[];
  userCoordinates: Coordinates | null;
  onSelectProvider: (provider: ServiceProvider) => void;
  onFallbackToList: () => void;
}

function escapeHtmlText(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function ProviderMapView({
  providers,
  userCoordinates,
  onSelectProvider,
  onFallbackToList,
}: ProviderMapViewProps) {
  const [mapError, setMapError] = useState(false);

  const mappableProviders = useMemo(
    () =>
      providers.filter(
        (p) =>
          typeof p.location.latitude === 'number' &&
          typeof p.location.longitude === 'number'
      ),
    [providers]
  );

  const mapHtml = useMemo(() => {
    const markers = mappableProviders.map((p) => ({
      id: p.id,
      name: escapeHtmlText(p.name),
      category: escapeHtmlText(p.categoryLabel),
      area: escapeHtmlText(p.location.areaLabel || p.location.address || ''),
      distance: escapeHtmlText(formatDistanceLabel(p.distanceKm) || ''),
      lat: p.location.latitude,
      lon: p.location.longitude,
    }));

    const centerLat =
      userCoordinates?.latitude ?? markers[0]?.lat ?? 19.1197;
    const centerLon =
      userCoordinates?.longitude ?? markers[0]?.lon ?? 72.8464;
    const initialZoom = userCoordinates || markers.length > 0 ? 12 : 10;

    return `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; background: #F8F3EA; font-family: -apple-system, sans-serif; }
    .popup-title { font-weight: 700; font-size: 14px; color: #171717; margin-bottom: 2px; }
    .popup-meta { font-size: 12px; color: #777777; margin-bottom: 6px; }
    .popup-btn { background: #E99000; color: #fff; border: 0; border-radius: 999px; padding: 6px 12px; font-size: 12px; font-weight: 700; cursor: pointer; }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    try {
      var map = L.map('map').setView([${centerLat}, ${centerLon}], ${initialZoom});
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '© OpenStreetMap'
      }).addTo(map);

      var bounds = [];
      ${
        userCoordinates
          ? `
      L.circleMarker([${userCoordinates.latitude}, ${userCoordinates.longitude}], {
        radius: 8,
        color: '#2563EB',
        fillColor: '#3B82F6',
        fillOpacity: 0.9,
        weight: 2
      }).addTo(map).bindPopup('Your Location');
      bounds.push([${userCoordinates.latitude}, ${userCoordinates.longitude}]);
      `
          : ''
      }

      var markers = ${JSON.stringify(markers)};
      markers.forEach(function(m) {
        var marker = L.marker([m.lat, m.lon]).addTo(map);
        var info = '<div class="popup-title">' + m.name + '</div>'
          + '<div class="popup-meta">' + m.category
          + (m.distance ? ' • ' + m.distance : '')
          + (m.area ? '<br/>' + m.area : '') + '</div>'
          + '<button class="popup-btn" onclick="selectProvider(\\'' + m.id.replace(/'/g, "\\\\'") + '\\')">View Details</button>';
        marker.bindPopup(info);
        bounds.push([m.lat, m.lon]);
      });

      if (bounds.length > 1) {
        map.fitBounds(bounds, { padding: [32, 32], maxZoom: 14 });
      }

      window.selectProvider = function(id) {
        var msg = JSON.stringify({ type: 'selectProvider', id: id });
        if (window.ReactNativeWebView) {
          window.ReactNativeWebView.postMessage(msg);
        } else if (window.parent && window.parent !== window) {
          window.parent.postMessage(msg, '*');
        }
      };
    } catch (e) {
      var errMsg = JSON.stringify({ type: 'mapError' });
      if (window.ReactNativeWebView) {
        window.ReactNativeWebView.postMessage(errMsg);
      } else if (window.parent && window.parent !== window) {
        window.parent.postMessage(errMsg, '*');
      }
    }
  </script>
</body>
</html>`;
  }, [mappableProviders, userCoordinates]);

  const handleBridgePayload = useCallback(
    (rawData: string) => {
      try {
        const payload = JSON.parse(rawData) as {
          type?: string;
          id?: string;
        };
        if (payload.type === 'mapError') {
          setMapError(true);
          return;
        }
        if (payload.type === 'selectProvider' && payload.id) {
          const match = mappableProviders.find((p) => p.id === payload.id);
          if (match) {
            onSelectProvider(match);
          }
        }
      } catch {
        // Ignore malformed bridge message
      }
    },
    [mappableProviders, onSelectProvider]
  );

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onWindowMessage = (event: MessageEvent) => {
      if (typeof event.data === 'string') {
        handleBridgePayload(event.data);
      }
    };
    window.addEventListener('message', onWindowMessage);
    return () => window.removeEventListener('message', onWindowMessage);
  }, [handleBridgePayload]);

  const handleMessage = (event: WebViewMessageEvent) => {
    handleBridgePayload(event.nativeEvent.data);
  };

  if (mappableProviders.length === 0) {
    return (
      <View style={styles.fallbackCard}>
        <View style={styles.iconCircle}>
          <Ionicons name="map-outline" size={28} color={Palette.primary} />
        </View>
        <Text style={styles.fallbackTitle}>No Map Coordinates Available</Text>
        <Text style={styles.fallbackBody}>
          None of the currently filtered providers include map latitude/longitude coordinates. Switch to List View to browse area-listed providers.
        </Text>
        <AppButton
          title="Switch to List View"
          onPress={onFallbackToList}
          compact
        />
      </View>
    );
  }

  if (mapError) {
    return (
      <View style={styles.fallbackCard}>
        <View style={styles.iconCircle}>
          <Ionicons
            name="cloud-offline-outline"
            size={28}
            color={Palette.primary}
          />
        </View>
        <Text style={styles.fallbackTitle}>Map Unavailable Offline</Text>
        <Text style={styles.fallbackBody}>
          OpenStreetMap tiles could not load right now. You can continue browsing all providers in List View.
        </Text>
        <AppButton
          title="Switch to List View"
          onPress={onFallbackToList}
          compact
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.mapFrame}>
        {Platform.OS === 'web' ? (
          React.createElement('iframe', {
            srcDoc: mapHtml,
            title: 'Pet Services Map',
            style: {
              border: 'none',
              width: '100%',
              height: '100%',
            },
          })
        ) : (
          <WebView
            originWhitelist={['*']}
            source={{ html: mapHtml }}
            onMessage={handleMessage}
            onError={() => setMapError(true)}
            javaScriptEnabled
            domStorageEnabled
            style={styles.webview}
          />
        )}
      </View>
      <View style={styles.captionBar}>
        <Ionicons
          name="information-circle-outline"
          size={15}
          color={Palette.mutedText}
        />
        <Text style={styles.captionText}>
          Showing {mappableProviders.length} mapped{' '}
          {mappableProviders.length === 1 ? 'provider' : 'providers'} via OpenStreetMap (no paid map API key required). Tap a pin to inspect.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.sm,
  },
  mapFrame: {
    height: 360,
    borderRadius: Radius.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.white,
  },
  webview: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  captionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.xs,
  },
  captionText: {
    ...Typography.caption,
    color: Palette.mutedText,
    flex: 1,
  },
  fallbackCard: {
    backgroundColor: Palette.white,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: Spacing.xxl,
    alignItems: 'center',
    gap: Spacing.md,
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Palette.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallbackTitle: {
    ...Typography.sectionTitle,
    color: Palette.charcoal,
    textAlign: 'center',
  },
  fallbackBody: {
    ...Typography.body,
    color: Palette.mutedText,
    textAlign: 'center',
  },
});
