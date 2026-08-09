/**
 * Navigation graph.
 *
 *   NavigationContainer
 *     └ RootStack (native stack)
 *         ├ Tabs (bottom tabs) ── Home · Upcoming · Insights · Settings
 *         ├ SubscriptionDetail   (pushed from any tab)
 *         ├ EditSubscription     (modal presentation, add + edit)
 *         └ About                (pushed from Settings)
 *
 * Detail and Edit live on the *root* stack rather than inside a per-tab stack
 * so they cover the tab bar and can be opened from more than one tab without
 * duplicating routes.
 */

import React, { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import {
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
  type NavigationContainerRef,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { AboutScreen } from '../screens/AboutScreen';
import { EditSubscriptionScreen } from '../screens/EditSubscriptionScreen';
import { HomeScreen } from '../screens/HomeScreen';
import { InsightsScreen } from '../screens/InsightsScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import { SubscriptionDetailScreen } from '../screens/SubscriptionDetailScreen';
import { UpcomingScreen } from '../screens/UpcomingScreen';
import { useTheme } from '../theme/ThemeContext';
import type { RootStackParamList, TabParamList } from './types';

const RootStack = createNativeStackNavigator<RootStackParamList>();
const Tabs = createBottomTabNavigator<TabParamList>();

const TAB_ICONS: Record<keyof TabParamList, keyof typeof Ionicons.glyphMap> = {
  Home: 'albums-outline',
  Upcoming: 'calendar-outline',
  Insights: 'stats-chart-outline',
  Settings: 'settings-outline',
};

function TabsNavigator() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Tabs.Navigator
      screenOptions={({ route }) => ({
        headerStyle: { backgroundColor: theme.colors.background },
        headerTitleStyle: { color: theme.colors.text, fontSize: 18, fontWeight: '700' },
        headerShadowVisible: false,
        tabBarActiveTintColor: theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.textMuted,
        /**
         * Sized explicitly. The default bar leaves each item ~33pt of content
         * box, which is less than a 22pt icon plus a 15pt label line — the
         * label then gets flex-shrunk and clipped. 60pt (plus the gesture-bar
         * inset) gives every item room for both.
         */
        tabBarStyle: {
          backgroundColor: theme.colors.surface,
          borderTopColor: theme.colors.border,
          height: 60 + insets.bottom,
          paddingTop: 4,
          paddingBottom: 4 + insets.bottom,
        },
        // An explicit lineHeight stops descenders being clipped by the label box.
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600', lineHeight: 15 },
        tabBarIcon: ({ color, focused }) => (
          <Ionicons
            // Solid glyph for the focused tab gives a second, non-colour cue.
            name={
              (focused
                ? TAB_ICONS[route.name].replace('-outline', '')
                : TAB_ICONS[route.name]) as keyof typeof Ionicons.glyphMap
            }
            size={22}
            color={color}
          />
        ),
      })}
    >
      <Tabs.Screen
        name="Home"
        component={HomeScreen}
        options={{ title: 'My subscriptions', tabBarLabel: 'Home' }}
      />
      <Tabs.Screen
        name="Upcoming"
        component={UpcomingScreen}
        options={{ title: 'Upcoming charges', tabBarLabel: 'Upcoming' }}
      />
      <Tabs.Screen
        name="Insights"
        component={InsightsScreen}
        options={{ title: 'Spending insights', tabBarLabel: 'Insights' }}
      />
      <Tabs.Screen
        name="Settings"
        component={SettingsScreen}
        options={{ title: 'Settings', tabBarLabel: 'Settings' }}
      />
    </Tabs.Navigator>
  );
}

export function RootNavigator() {
  const theme = useTheme();
  const navigationRef = useRef<NavigationContainerRef<RootStackParamList>>(null);

  /**
   * Tapping a reminder should open the subscription it is about. The listener
   * is registered once and uses the container ref because it fires outside the
   * React tree.
   */
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const subscription = Notifications.addNotificationResponseReceivedListener(
      (response) => {
        const id = response.notification.request.content.data?.subscriptionId;
        if (typeof id === 'string' && navigationRef.current?.isReady()) {
          navigationRef.current.navigate('SubscriptionDetail', { id });
        }
      },
    );
    return () => subscription.remove();
  }, []);

  const navTheme = {
    ...(theme.dark ? DarkTheme : DefaultTheme),
    colors: {
      ...(theme.dark ? DarkTheme : DefaultTheme).colors,
      primary: theme.colors.primary,
      background: theme.colors.background,
      card: theme.colors.surface,
      text: theme.colors.text,
      border: theme.colors.border,
    },
  };

  return (
    <NavigationContainer ref={navigationRef} theme={navTheme}>
      <RootStack.Navigator
        screenOptions={{
          headerStyle: { backgroundColor: theme.colors.background },
          headerTitleStyle: { color: theme.colors.text },
          headerTintColor: theme.colors.primary,
          headerShadowVisible: false,
          contentStyle: { backgroundColor: theme.colors.background },
        }}
      >
        <RootStack.Screen
          name="Tabs"
          component={TabsNavigator}
          options={{ headerShown: false }}
        />
        <RootStack.Screen
          name="SubscriptionDetail"
          component={SubscriptionDetailScreen}
          options={{ title: 'Details' }}
        />
        <RootStack.Screen
          name="EditSubscription"
          component={EditSubscriptionScreen}
          options={{ presentation: 'modal', title: 'Subscription' }}
        />
        <RootStack.Screen
          name="About"
          component={AboutScreen}
          options={{ title: 'About & licences' }}
        />
      </RootStack.Navigator>
    </NavigationContainer>
  );
}
