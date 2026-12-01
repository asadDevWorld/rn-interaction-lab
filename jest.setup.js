/* global jest */
// Gesture Handler's Jest mock asks Worklets for the UI runtime, which the web build used
// under Jest does not provide. Returning undefined keeps the rest of the mock working.
jest.mock('react-native-worklets', () => {
  const actual = jest.requireActual('react-native-worklets');
  return { ...actual, getUIRuntimeHolder: () => undefined };
});
// Skia needs a native module under Jest. The tests only mount the components, so a light stand-in
// is enough: drawing components (capitalised exports) render as Views, and every API object or
// function (Skia.*, matchFont, vec, createPicture, enums) is a chainable no-op that reads as 0.
jest.mock('@shopify/react-native-skia', () => {
  const { View } = jest.requireActual('react-native');
  const anything = () =>
    new Proxy(function () {}, {
      get: (_target, prop) => {
        if (prop === Symbol.toPrimitive) {
          return () => 0;
        }
        if (prop === 'then' || prop === '$$typeof') {
          return undefined;
        }
        return anything();
      },
      apply: () => anything(),
      construct: () => anything(),
    });
  const api = new Set([
    'Skia',
    'TileMode',
    'BlendMode',
    'PaintStyle',
    'StrokeCap',
    'StrokeJoin',
    'ClipOp',
    'FontWeight',
    'FontSlant',
  ]);
  return new Proxy(
    {},
    {
      get: (_target, prop) => {
        if (prop === '__esModule') {
          return true;
        }
        if (typeof prop === 'string' && /^[A-Z]/.test(prop) && !api.has(prop)) {
          return View;
        }
        return anything();
      },
    }
  );
});
jest.mock('expo-linear-gradient', () => {
  const { View } = jest.requireActual('react-native');
  return { LinearGradient: View };
});
jest.mock('@expo/vector-icons', () => {
  const { View } = jest.requireActual('react-native');
  return { MaterialIcons: View };
});
require('react-native-reanimated').setUpTests();
require('react-native-gesture-handler/jestSetup');
