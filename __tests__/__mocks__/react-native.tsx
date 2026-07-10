/**
 * Lightweight mock of the pieces of `react-native` that PullToRefresh uses.
 *
 * The real react-native package cannot be evaluated under plain jest/node, so
 * this mock provides just enough behaviour to exercise the component logic:
 *  - host components are plain string element types so react-test-renderer can
 *    render them,
 *  - `Animated.Value` synchronously notifies its listeners on change,
 *  - `Animated.timing` drives the value to `toValue` when started.
 */

type Listener = (state: { value: number }) => void;

export class AnimatedValue {
    _value: number;
    _listeners: { [id: string]: Listener };
    _nextId: number;

    constructor(value: number) {
        this._value = value;
        this._listeners = {};
        this._nextId = 1;
    }

    addListener(cb: Listener): string {
        const id = String(this._nextId++);
        this._listeners[id] = cb;
        return id;
    }

    removeListener(id: string) {
        delete this._listeners[id];
    }

    removeAllListeners() {
        this._listeners = {};
    }

    setValue(value: number) {
        this._value = value;
        Object.keys(this._listeners).forEach(id => {
            this._listeners[id]({ value });
        });
    }

    __getValue() {
        return this._value;
    }
}

const timing = jest.fn((value: AnimatedValue, config: { toValue: number }) => ({
    start: jest.fn((cb?: (result: { finished: boolean }) => void) => {
        if (value && typeof config.toValue === 'number') {
            value.setValue(config.toValue);
        }
        if (cb) {
            cb({ finished: true });
        }
    }),
}));

const divide = jest.fn((a: any, b: any) => ({ __animatedDivide: true, a, b }));

export const Animated = {
    Value: AnimatedValue,
    View: 'Animated.View',
    timing,
    divide,
};

export const PanResponder = {
    create: jest.fn((config: any) => ({
        panHandlers: { __panConfig: config },
    })),
};

export const View = 'View';
export const FlatList = 'FlatList';
export const ScrollView = 'ScrollView';
export const Text = 'Text';
