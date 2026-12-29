/**
 * @format
 */

import 'react-native-gesture-handler';
import { AppRegistry } from 'react-native';
import notifee from '@notifee/react-native';
import App from './App';
import { name as appName } from './app.json';
import { FEATURE_FLAGS } from './src/config/appConfig';
import { handleNotificationEvent } from './src/services/notifications';

if (FEATURE_FLAGS.ENABLE_NOTIFICATIONS) {
  notifee.onBackgroundEvent(handleNotificationEvent);
}

AppRegistry.registerComponent(appName, () => App);
