/**
 * Shared helpers for PullToRefresh
 */

import { Animated } from 'react-native';

/**
 * Return `preferred` when it is a valid (truthy) number, otherwise `fallback`.
 * Used to resolve optional height props (e.g. refreshTriggerHeight,
 * refreshingHoldHeight) that default to headerHeight.
 */
export function resolveHeight(preferred: number | undefined, fallback: number): number {
    return preferred || fallback;
}

/**
 * Animate an Animated.Value to `toValue` over `duration` ms, driven natively.
 * Wraps the repeated Animated.timing(...).start() pattern used to move the
 * pull-to-refresh container.
 */
export function animateTo(value: Animated.Value, toValue: number, duration: number): void {
    Animated.timing(value, {
        toValue,
        duration,
        useNativeDriver: true,
    }).start();
}
