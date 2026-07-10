import React from 'react';
import { Animated, PanResponder, FlatList } from 'react-native';
import TestRenderer, { ReactTestRenderer } from 'react-test-renderer';

import PullToRefresh, { Props } from '../src/PullToRefresh';

const setProgressMock = jest.fn();

class MockHeader extends React.Component<any> {
    setProgress(arg: { pullDistance: number; percent: number }) {
        setProgressMock(arg);
    }
    render() {
        return null;
    }
}

type PartialProps = Partial<Props>;

function createComponent(overrides: PartialProps = {}) {
    const onRefresh = jest.fn();
    const props: Props = {
        HeaderComponent: MockHeader as any,
        headerHeight: 100,
        refreshing: false,
        onRefresh,
        children: <FlatList /> as any,
        style: {},
        topPullThreshold: 2,
        ...overrides,
    } as Props;

    let renderer!: ReactTestRenderer;
    TestRenderer.act(() => {
        renderer = TestRenderer.create(<PullToRefresh {...props} />);
    });
    const instance = renderer.root.instance as PullToRefresh;
    return { renderer, instance, props, onRefresh };
}

beforeEach(() => {
    jest.clearAllMocks();
});

describe('PullToRefresh - static config', () => {
    it('exposes sensible defaultProps', () => {
        expect(PullToRefresh.defaultProps.topPullThreshold).toBe(2);
        expect(PullToRefresh.defaultProps.refreshing).toBe(false);
        expect(PullToRefresh.defaultProps.style).toBeDefined();
    });

    it('creates a PanResponder on construction', () => {
        createComponent();
        expect(PanResponder.create).toHaveBeenCalled();
        const config = (PanResponder.create as jest.Mock).mock.calls[0][0];
        expect(typeof config.onMoveShouldSetPanResponderCapture).toBe('function');
        expect(typeof config.onPanResponderMove).toBe('function');
        expect(typeof config.onPanResponderRelease).toBe('function');
        expect(config.onShouldBlockNativeResponder()).toBe(true);
    });
});

describe('PullToRefresh - rendering', () => {
    it('injects scroll props and a ref onto the single child', () => {
        const { renderer } = createComponent();
        const child = renderer.root.findByType(FlatList as any);
        expect(child.props.bounces).toBe(false);
        expect(child.props.alwaysBounceVertical).toBe(false);
        expect(child.props.scrollEnabled).toBe(false);
        expect(typeof child.props.onScroll).toBe('function');
    });

    it('renders the provided HeaderComponent and captures a ref to it', () => {
        const { renderer, instance } = createComponent();
        expect(renderer.root.findByType(MockHeader as any)).toBeTruthy();
        expect(instance.headerRef).toBeInstanceOf(MockHeader);
    });
});

describe('PullToRefresh - responder negotiation', () => {
    it('rejects a new pull while already refreshing', () => {
        const { instance } = createComponent({ refreshing: true });
        expect(instance.onMoveShouldSetResponder({} as any, { dy: 10 } as any)).toBe(false);
    });

    it('claims the gesture when the inner scroll is disabled', () => {
        const { instance } = createComponent();
        expect(instance.onMoveShouldSetResponder({} as any, { dy: 10 } as any)).toBe(true);
    });

    it('declines the gesture once the inner scroll is enabled', () => {
        const { instance } = createComponent();
        TestRenderer.act(() => {
            instance.setState({ scrollEnabled: true });
        });
        expect(instance.onMoveShouldSetResponder({} as any, { dy: 10 } as any)).toBe(false);
    });

    it('never yields the responder to native components', () => {
        const { instance } = createComponent();
        expect(instance.onResponderTerminationRequest({} as any)).toBe(false);
    });

    it('has no-op grant/reject handlers', () => {
        const { instance } = createComponent();
        expect(() => instance.onResponderGrant({} as any, {} as any)).not.toThrow();
        expect(() => instance.onResponderReject({} as any, {} as any)).not.toThrow();
    });
});

describe('PullToRefresh - pull movement', () => {
    it('translates the container down and reports progress to the header', () => {
        const { instance } = createComponent({ headerHeight: 100, refreshTriggerHeight: 200 });
        instance.onPanResponderMove({} as any, { dy: 50 } as any);
        expect(instance.containerTranslateY).toBe(50);
        expect(setProgressMock).toHaveBeenCalledWith({ pullDistance: 50, percent: 50 / 200 });
    });

    it('falls back to headerHeight for percent when no refreshTriggerHeight is set', () => {
        const { instance } = createComponent({ headerHeight: 80 });
        instance.onPanResponderMove({} as any, { dy: 40 } as any);
        expect(setProgressMock).toHaveBeenCalledWith({ pullDistance: 40, percent: 40 / 80 });
    });

    it('scrolls a FlatList child via scrollToOffset when dragging up', () => {
        const { instance } = createComponent();
        const scrollToOffset = jest.fn();
        instance.scrollRef = { scrollToOffset };
        instance.onPanResponderMove({} as any, { dy: -30 } as any);
        expect(scrollToOffset).toHaveBeenCalledWith({ offset: 30, animated: true });
    });

    it('scrolls a ScrollView child via scrollTo when dragging up', () => {
        const { instance } = createComponent();
        const scrollTo = jest.fn();
        instance.scrollRef = { scrollTo };
        instance.onPanResponderMove({} as any, { dy: -25 } as any);
        expect(scrollTo).toHaveBeenCalledWith({ y: 25, animated: true });
    });

    it('does not throw when dragging up without an inner scroll ref', () => {
        const { instance } = createComponent();
        instance.scrollRef = null;
        expect(() => instance.onPanResponderMove({} as any, { dy: -10 } as any)).not.toThrow();
    });
});

describe('PullToRefresh - release / terminate', () => {
    it('triggers onRefresh once the pull passes the trigger height', () => {
        const { instance, onRefresh } = createComponent({ headerHeight: 100, refreshTriggerHeight: 120 });
        instance.containerTranslateY = 130;
        instance.onPanResponderRelease({} as any, {} as any);
        expect(onRefresh).toHaveBeenCalledTimes(1);
    });

    it('resets the container without refreshing when below the threshold', () => {
        const { instance, onRefresh } = createComponent({ headerHeight: 100 });
        instance.containerTranslateY = 40;
        (Animated.timing as jest.Mock).mockClear();
        instance.onPanResponderRelease({} as any, {} as any);
        expect(onRefresh).not.toHaveBeenCalled();
        expect(Animated.timing).toHaveBeenCalledWith(
            instance.state.containerTop,
            expect.objectContaining({ toValue: 0 }),
        );
    });

    it('resets the container on responder termination', () => {
        const { instance } = createComponent();
        (Animated.timing as jest.Mock).mockClear();
        instance.onPanResponderTerminate({} as any, {} as any);
        expect(Animated.timing).toHaveBeenCalledWith(
            instance.state.containerTop,
            expect.objectContaining({ toValue: 0 }),
        );
    });
});

describe('PullToRefresh - inner scroll tracking', () => {
    it('records the inner scroll offset from scroll events', () => {
        const { instance } = createComponent();
        instance.innerScrollCallback({ nativeEvent: { contentOffset: { y: 25 } } } as any);
        expect(instance.innerScrollTop).toBe(25);
    });

    it('isInnerScrollTop reflects the topPullThreshold', () => {
        const { instance } = createComponent({ topPullThreshold: 2 });
        instance.innerScrollTop = 2;
        expect(instance.isInnerScrollTop()).toBe(true);
        instance.innerScrollTop = 3;
        expect(instance.isInnerScrollTop()).toBe(false);
    });

    it('enables inner scroll when scrolled away from the top and disables it back at top', () => {
        const { instance } = createComponent({ topPullThreshold: 2 });
        instance.innerScrollTop = 50;
        instance.checkScroll();
        expect(instance.state.scrollEnabled).toBe(true);

        instance.innerScrollTop = 0;
        instance.checkScroll();
        expect(instance.state.scrollEnabled).toBe(false);
    });

    it('updateInnerScrollRef stores the inner scroll ref', () => {
        const { instance } = createComponent();
        const ref = { scrollToOffset: jest.fn() };
        instance.updateInnerScrollRef(ref);
        expect(instance.scrollRef).toBe(ref);
    });
});

describe('PullToRefresh - refreshing lifecycle', () => {
    it('animates the container to the hold height when refreshing starts', () => {
        const { renderer, instance, props } = createComponent({ headerHeight: 100, refreshingHoldHeight: 140 });
        (Animated.timing as jest.Mock).mockClear();
        TestRenderer.act(() => {
            renderer.update(<PullToRefresh {...props} refreshing={true} />);
        });
        expect(Animated.timing).toHaveBeenCalledWith(
            instance.state.containerTop,
            expect.objectContaining({ toValue: 140 }),
        );
    });

    it('animates the container back to the top when refreshing ends', () => {
        const { renderer, instance, props } = createComponent({ headerHeight: 100, refreshing: true });
        (Animated.timing as jest.Mock).mockClear();
        TestRenderer.act(() => {
            renderer.update(<PullToRefresh {...props} refreshing={false} />);
        });
        expect(Animated.timing).toHaveBeenCalledWith(
            instance.state.containerTop,
            expect.objectContaining({ toValue: 0 }),
        );
    });

    it('does not animate when the refreshing flag is unchanged', () => {
        const { renderer, props } = createComponent({ headerHeight: 100 });
        (Animated.timing as jest.Mock).mockClear();
        TestRenderer.act(() => {
            renderer.update(<PullToRefresh {...props} refreshing={false} />);
        });
        expect(Animated.timing).not.toHaveBeenCalled();
    });

    it('removes container listeners on unmount', () => {
        const { renderer, instance } = createComponent();
        const removeSpy = jest.spyOn(instance.state.containerTop, 'removeAllListeners');
        TestRenderer.act(() => {
            renderer.unmount();
        });
        expect(removeSpy).toHaveBeenCalled();
    });
});
