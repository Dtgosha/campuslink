import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { db, doc, updateDoc } from './firebase';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

export async function registerForPushNotificationsAsync(userId) {
  if (Platform.OS === 'web') return null;

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') return null;

  try {
    const tokenData = await Notifications.getExpoPushTokenAsync();
    const token = tokenData.data;
    if (userId && userId !== 'dev_denny') {
      await updateDoc(doc(db, 'users', userId), { pushToken: token });
    }
    return token;
  } catch (err) {
    console.error('[Push] Token error:', err);
    return null;
  }
}

export async function sendPushNotification(pushToken, title, body, data = {}) {
  if (!pushToken || Platform.OS === 'web') return;
  try {
    await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ to: pushToken, title, body, data, sound: 'default' }),
    });
  } catch (err) {
    console.error('[Push] Send error:', err);
  }
}
