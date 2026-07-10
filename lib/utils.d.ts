/**
 * Shared helpers for PullToRefresh
 */
import { Animated } from 'react-native';
/**
 * Return `preferred` when it is a valid (truthy) number, otherwise `fallback`.
 * Used to resolve optional height props (e.g. refreshTriggerHeight,
 * refreshingHoldHeight) that default to headerHeight.
 */
export declare function resolveHeight(preferred: number | undefined, fallback: number): number;
/**
 * Animate an Animated.Value to `toValue` over `duration` ms, driven natively.
 * Wraps the repeated Animated.timing(...).start() pattern used to move the
 * pull-to-refresh container.
 */
export declare function animateTo(value: Animated.Value, toValue: number, duration: number): void;
