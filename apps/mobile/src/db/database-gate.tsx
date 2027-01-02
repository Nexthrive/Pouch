import * as SplashScreen from 'expo-splash-screen';
import { type ReactNode, useCallback, useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useTheme } from '@/hooks/use-theme';
import { initializeDatabase } from './client';

type InitStatus = 'loading' | 'ready' | 'error';

interface DatabaseGateProps {
  readonly children: ReactNode;
}

export function DatabaseGate({ children }: DatabaseGateProps) {
  const [status, setStatus] = useState<InitStatus>(Platform.OS === 'web' ? 'ready' : 'loading');
  const theme = useTheme();

  const runInit = useCallback(() => {
    if (Platform.OS === 'web') {
      setStatus('ready');
      return;
    }

    setStatus('loading');
    try {
      initializeDatabase();
      setStatus('ready');
    } catch (error) {
      if (__DEV__) {
        const detail = error instanceof Error ? `${error.name}: ${error.message}` : 'Unknown error';
        console.error(`Database initialization failed: ${detail}`);
      }
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    runInit();
  }, [runInit]);

  useEffect(() => {
    if (status === 'error') {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [status]);

  if (status === 'loading') {
    return null;
  }

  if (status === 'error') {
    return (
      <ThemedView style={styles.container}>
        <ThemedText type="subtitle" style={styles.title}>
          Database error
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary" style={styles.message}>
          Unable to prepare the local database. Your existing data was not changed.
        </ThemedText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Try again"
          onPress={runInit}
          style={({ pressed }) => [
            styles.retryButton,
            { backgroundColor: theme.backgroundElement, borderColor: theme.textSecondary },
            pressed && styles.retryButtonPressed,
          ]}
        >
          <ThemedText type="smallBold">Try again</ThemedText>
        </Pressable>
      </ThemedView>
    );
  }

  return children;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    gap: 12,
  },
  title: {
    textAlign: 'center',
  },
  message: {
    textAlign: 'center',
    maxWidth: 320,
  },
  retryButton: {
    marginTop: 8,
    minWidth: 140,
    minHeight: 48,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryButtonPressed: {
    opacity: 0.7,
  },
});
