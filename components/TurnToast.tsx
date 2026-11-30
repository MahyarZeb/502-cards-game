import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

interface TurnToastProps {
  message: string | null;
}

export default function TurnToast({ message }: TurnToastProps) {
  const opacity = useSharedValue(0);
  const translateY = useSharedValue(-12);
  const iconRotation = useSharedValue(-8);

  useEffect(() => {
    if (!message) return;
    opacity.value = withSequence(withTiming(1, { duration: 180 }), withTiming(1, { duration: 1000 }), withTiming(0, { duration: 220 }));
    translateY.value = withSequence(withTiming(0, { duration: 180 }), withTiming(0, { duration: 1000 }), withTiming(-12, { duration: 220 }));
    iconRotation.value = withSequence(
      withTiming(12, { duration: 150 }),
      withTiming(-12, { duration: 150 }),
      withTiming(0, { duration: 150 })
    );
  }, [message, opacity, translateY]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  const iconAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${iconRotation.value}deg` }],
  }));

  if (!message) return null;

  return (
    <Animated.View style={[styles.toast, animatedStyle]} pointerEvents="none">
      <Animated.View style={[styles.icon, iconAnimatedStyle]}>
        <Text style={styles.iconText}>🃏</Text>
      </Animated.View>
      <View style={styles.copy}>
        <Text style={styles.eyebrow}>Turn Update</Text>
        <Text style={styles.message}>{message}</Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    zIndex: 30,
    top: 72,
    alignSelf: 'center',
    width: '88%',
    maxWidth: 420,
    minHeight: 64,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#FFD84D',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.28,
    shadowRadius: 14,
    elevation: 12,
  },
  icon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#FFF3BE',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  iconText: { fontSize: 22 },
  copy: { flex: 1 },
  eyebrow: { color: '#7A6822', fontSize: 10, fontWeight: '900', letterSpacing: 1.2, textTransform: 'uppercase' },
  message: { color: '#172033', fontSize: 15, lineHeight: 20, fontWeight: '900', marginTop: 2 },
});
