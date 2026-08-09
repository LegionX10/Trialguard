/**
 * Navigation route maps.
 *
 * Typing the param lists here gives compile-time checking on every
 * `navigation.navigate(...)` call and on `route.params` inside screens.
 */

import type { NavigatorScreenParams } from '@react-navigation/native';

export type TabParamList = {
  Home: undefined;
  Upcoming: undefined;
  Insights: undefined;
  Settings: undefined;
};

export type RootStackParamList = {
  Tabs: NavigatorScreenParams<TabParamList>;
  SubscriptionDetail: { id: string };
  /** `id` absent = create; present = edit. */
  EditSubscription: { id?: string } | undefined;
  About: undefined;
};

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace ReactNavigation {
    interface RootParamList extends RootStackParamList {}
  }
}
