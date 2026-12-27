import { Platform, type GestureResponderEvent, type PressableProps } from 'react-native';

/**
 * On native (Android/iOS), fire on onPressIn for zero touch-up latency.
 * On web (iOS Safari & desktop), fire on onPress (native DOM click) so quick
 * <50ms taps/clicks aren't dropped by react-native-web's PressResponder
 * DEFAULT_PRESS_DELAY_MS (50ms) and ScrollView drags don't misfire buttons.
 */
export function pressAction(
  handler: (event: GestureResponderEvent) => void
): Pick<PressableProps, 'onPress' | 'onPressIn'> {
  return Platform.OS === 'web' ? { onPress: handler } : { onPressIn: handler };
}
