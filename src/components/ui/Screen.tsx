import { MaterialDesignIcons } from '@react-native-vector-icons/material-design-icons';
import { router } from 'expo-router';
import { type ComponentProps, type PropsWithChildren, useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Keyboard, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { DangerZoneToken, EmptyStateToken, ErrorScreenToken, FormScreenToken, FormSectionToken, HeaderActionToken, LoadingScreenToken } from '@/theme/Token';
import { colors, glow } from '@/theme/tokens';
import { hapticTap } from '@/utils/haptics';
import Button from '@/components/ui/Button';
import Notice from '@/components/ui/Notice';
import { Body, Caption, Heading } from '@/components/ui/Typography';

type IconName = ComponentProps<typeof MaterialDesignIcons>['name'];

/**
 * Pantalla con scroll para formularios. Tocar fuera de un campo cierra el
 * teclado (`keyboardShouldPersistTaps="handled"`), en iOS `automaticallyAdjustKeyboardInsets`
 * corre el contenido y en Android medimos el solapamiento real del teclado
 * (compatible con edge-to-edge y `adjustResize`) para encoger el scroll y
 * mantener visible el campo activo.
 */
export function FormScreen({ children, centered }: PropsWithChildren<{ centered?: boolean }>) {
  const containerRef = useRef<View>(null);
  const scrollRef = useRef<ScrollView>(null);
  const scrollYRef = useRef(0);
  const pendingKeyboardTopRef = useRef<number | null>(null);
  const [keyboardInset, setKeyboardInset] = useState(0);

  const ensureFocusedVisible = useCallback((keyboardTop: number) => {
    requestAnimationFrame(() => {
      const focused = TextInput.State.currentlyFocusedInput();
      if (!focused || typeof focused.measureInWindow !== 'function') return;
      focused.measureInWindow((_ix, iy, _iw, ih) => {
        const extra = iy + ih + 24 - keyboardTop;
        if (extra > 0) {
          scrollRef.current?.scrollTo({ y: Math.max(scrollYRef.current + extra, 0), animated: true });
        }
      });
    });
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'android') return;

    const showSub = Keyboard.addListener('keyboardDidShow', (event) => {
      const keyboardTop = event.endCoordinates.screenY;
      containerRef.current?.measureInWindow((_x, y, _w, height) => {
        const overlap = Math.max(y + height - keyboardTop, 0);
        setKeyboardInset((prev) => {
          if (prev === overlap) {
            ensureFocusedVisible(keyboardTop);
          } else {
            pendingKeyboardTopRef.current = keyboardTop;
          }
          return overlap;
        });
      });
    });

    const hideSub = Keyboard.addListener('keyboardDidHide', () => {
      pendingKeyboardTopRef.current = null;
      setKeyboardInset(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [ensureFocusedVisible]);

  return (
    <View
      ref={containerRef}
      className={FormScreenToken.container}
      style={keyboardInset > 0 ? { paddingBottom: keyboardInset } : undefined}>
      <ScrollView
        ref={scrollRef}
        className={FormScreenToken.container}
        contentContainerClassName={`${FormScreenToken.content} ${centered ? FormScreenToken.centered : ''}`}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        scrollEventThrottle={16}
        onScroll={(event) => {
          scrollYRef.current = event.nativeEvent.contentOffset.y;
        }}
        onLayout={() => {
          const keyboardTop = pendingKeyboardTopRef.current;
          if (keyboardTop === null) return;
          pendingKeyboardTopRef.current = null;
          ensureFocusedVisible(keyboardTop);
        }}
        automaticallyAdjustKeyboardInsets>
        <View className={FormScreenToken.inner}>{children}</View>
      </ScrollView>
    </View>
  );
}

export function LoadingScreen() {
  return (
    <View className={LoadingScreenToken.container}>
      <ActivityIndicator color={colors.primary} size="large" />
    </View>
  );
}

/** Cuando el detalle de algo no se pudo cargar: el porqué y la salida. */
export function ErrorScreen({ message }: { message: string }) {
  return (
    <View className={ErrorScreenToken.container}>
      <Heading level="h2" className={ErrorScreenToken.title}>
        No se pudo cargar
      </Heading>
      <Notice message={message} />
      <Button text="Volver" variant="secondary" onPress={() => router.back()} />
    </View>
  );
}

/** Bloque de un formulario largo: agrupa campos relacionados bajo un título. */
export function FormSection({
  title,
  description,
  children,
}: PropsWithChildren<{ title: string; description?: string }>) {
  return (
    <View className={FormSectionToken.container}>
      <View className={FormSectionToken.header}>
        <Heading level="h3">{title}</Heading>
        {!!description && <Caption>{description}</Caption>}
      </View>
      {children}
    </View>
  );
}

/** Lista sin resultados: dice por qué y, si aplica, cómo salir de ahí. */
export function EmptyState({
  icon,
  title,
  message,
}: {
  icon: IconName;
  title: string;
  message: string;
}) {
  return (
    <View className={EmptyStateToken.container}>
      <MaterialDesignIcons name={icon} size={EmptyStateToken.iconSize} color={colors.disabledText} />
      <Heading level="h3" className={EmptyStateToken.text}>
        {title}
      </Heading>
      <Body muted className={EmptyStateToken.text}>
        {message}
      </Body>
    </View>
  );
}

/** Botón redondo del header para crear ("+"). */
export function HeaderAction({
  icon = 'plus',
  label,
  onPress,
}: {
  icon?: IconName;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={() => {
        hapticTap();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      className={HeaderActionToken.container}
      style={{ boxShadow: glow.primary }}>
      <MaterialDesignIcons name={icon} size={HeaderActionToken.iconSize} color={colors.inkInverted} />
      <Text className={HeaderActionToken.label}>Nuevo</Text>
    </Pressable>
  );
}

/**
 * Acción destructiva de un detalle. Va al final y separada de "Guardar" para
 * que nadie la toque por accidente.
 */
export function DangerZone({
  description,
  buttonText,
  onPress,
  disabled,
}: {
  description: string;
  buttonText: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <View className={DangerZoneToken.container}>
      <Text className={DangerZoneToken.title}>Zona de peligro</Text>
      <Caption>{description}</Caption>
      <Button text={buttonText} icon="delete-outline" variant="danger" onPress={onPress} disabled={disabled} />
    </View>
  );
}
