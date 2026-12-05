import {useEffect} from 'react'
import {type StyleProp, type TextStyle} from 'react-native'
import Animated, {
  cancelAnimation,
  Easing,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated'

import {useA11y} from '#/state/a11y'
import {Text} from '#/components/Typography'
import {getEnsNameFromAtprotoHandle} from './identity'

const RAINBOW_COLORS = [
  '#FF3B30',
  '#FF9500',
  '#FFCC00',
  '#34C759',
  '#00C7BE',
  '#007AFF',
  '#AF52DE',
  '#FF3B30',
]
const RAINBOW_STOPS = RAINBOW_COLORS.map(
  (_, index) => index / (RAINBOW_COLORS.length - 1),
)

function RainbowLetter({
  character,
  index,
  count,
  progress,
}: {
  character: string
  index: number
  count: number
  progress: ReturnType<typeof useSharedValue<number>>
}) {
  const animatedStyle = useAnimatedStyle(() => {
    const phase = (progress.get() + index / Math.max(count, 1)) % 1
    return {
      color: interpolateColor(phase, RAINBOW_STOPS, RAINBOW_COLORS),
    }
  })

  return <Animated.Text style={animatedStyle}>{character}</Animated.Text>
}

/** Render normal handles as text and .eth.xyz handles with a moving rainbow. */
export function RainbowHandle({
  handle,
  prefix = '@',
  forceLeftToRight = true,
  numberOfLines = 1,
  style,
}: {
  handle: string
  prefix?: string
  forceLeftToRight?: boolean
  numberOfLines?: number
  style?: StyleProp<TextStyle>
}) {
  const {reduceMotionEnabled} = useA11y()
  const progress = useSharedValue(0)
  const isEnsAlias = !!getEnsNameFromAtprotoHandle(handle)
  const displayValue = `${prefix}${handle.toLocaleLowerCase()}`

  useEffect(() => {
    if (!isEnsAlias || reduceMotionEnabled) {
      progress.set(0)
      return
    }

    progress.set(
      withRepeat(
        withTiming(1, {
          duration: 3600,
          easing: Easing.linear,
        }),
        -1,
        false,
      ),
    )

    return () => cancelAnimation(progress)
  }, [isEnsAlias, progress, reduceMotionEnabled])

  // sanitizeHandle is used by the parent component for invalid-handle handling.
  // forceLeftToRight is kept as an explicit prop for a stable call-site contract.
  const value = forceLeftToRight
    ? displayValue
    : displayValue

  return (
    <Text emoji numberOfLines={numberOfLines} style={style}>
      {isEnsAlias ? (
        Array.from(value).map((character, index) => (
          <RainbowLetter
            key={index}
            character={character}
            index={index}
            count={Array.from(value).length}
            progress={progress}
          />
        ))
      ) : (
        value
      )}
    </Text>
  )
}
