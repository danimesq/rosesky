import {useEffect} from 'react'
import Animated, {
  cancelAnimation,
  Easing,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated'

import {sanitizeHandle} from '#/lib/strings/handles'
import {useA11y} from '#/state/a11y'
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
  progress: SharedValue<number>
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
}: {
  handle: string
  prefix?: string
  forceLeftToRight?: boolean
}) {
  const value = sanitizeHandle(handle, prefix, forceLeftToRight)

  // Keep the animation hooks and shared value out of the common handle path.
  if (!getEnsNameFromAtprotoHandle(handle)) return value

  return <RainbowAnimatedHandle value={value} />
}

function RainbowAnimatedHandle({value}: {value: string}) {
  const {reduceMotionEnabled} = useA11y()
  const progress = useSharedValue(0)
  const characters = Array.from(value)

  useEffect(() => {
    if (reduceMotionEnabled) {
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
  }, [progress, reduceMotionEnabled])

  return (
    <>
      {characters.map((character, index) => (
        <RainbowLetter
          key={index}
          character={character}
          index={index}
          count={characters.length}
          progress={progress}
        />
      ))}
    </>
  )
}
