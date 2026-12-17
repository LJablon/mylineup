// Native modules that have no JS implementation under Jest.
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

jest.mock('@stripe/stripe-react-native', () => ({
  initStripe: jest.fn(async () => undefined),
  initPaymentSheet: jest.fn(async () => ({})),
  presentPaymentSheet: jest.fn(async () => ({})),
}));

jest.mock('expo-video', () => {
  const { createElement } = require('react');
  const { View } = require('react-native');
  const player = { play: jest.fn(), pause: jest.fn(), muted: true, loop: true, playing: false, addListener: jest.fn(() => ({ remove: jest.fn() })) };
  return { useVideoPlayer: jest.fn((_src: unknown, setup?: (p: typeof player) => void) => (setup?.(player), player)), VideoView: (props: object) => createElement(View, { testID: 'video-view', ...props }) };
});

jest.mock('expo', () => ({ ...jest.requireActual('expo'), useEvent: (_p: unknown, _e: string, initial: unknown) => initial }));

jest.mock('react-native-webview', () => {
  const { createElement } = require('react');
  const { View } = require('react-native');
  return { WebView: (props: object) => createElement(View, { testID: 'webview', ...props }) };
});

jest.mock('expo-web-browser', () => ({ openBrowserAsync: jest.fn(async () => ({ type: 'opened' })) }));

jest.mock('expo-location', () => ({
  requestForegroundPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  getCurrentPositionAsync: jest.fn(async () => ({ coords: { latitude: 32.72, longitude: -117.16 } })),
}));
