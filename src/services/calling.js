// Voice/Video calls via Jitsi Meet — works in Expo Go, no native modules needed.
// Both participants open the same room URL from their device browser.
import * as WebBrowser from 'expo-web-browser';

/**
 * Launch a Jitsi Meet call room in the system browser.
 * channelName is used as the room identifier — both users must use the same chatId.
 */
export async function startCall(chatId, callerName = '') {
  // Sanitise to a valid URL segment
  const room = `CampusLink-NUST-${chatId.replace(/[^a-zA-Z0-9]/g, '')}`;
  const url  = `https://meet.jit.si/${room}#userInfo.displayName="${encodeURIComponent(callerName)}"`;
  try {
    await WebBrowser.openBrowserAsync(url, {
      toolbarColor: '#1a56db',
      enableBarCollapsing: true,
    });
  } catch (err) {
    console.error('[Call] Could not open browser:', err);
  }
}
