import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';

import { centsToDollarString } from '@/lib/balances';

/**
 * Opens Venmo pre-filled with recipient/amount/note; falls back to the web
 * pay page if the app isn't installed. Requires LSApplicationQueriesSchemes:
 * ["venmo"] in app.json for canOpenURL to work on iOS.
 */
export async function payWithVenmo(handle: string, amountCents: number, note: string) {
  const amount = centsToDollarString(amountCents);
  const encodedNote = encodeURIComponent(note);
  const appUrl = `venmo://paycharge?txn=pay&recipients=${handle}&amount=${amount}&note=${encodedNote}`;
  const webUrl = `https://account.venmo.com/pay?recipients=${handle}&amount=${amount}&note=${encodedNote}&txn=pay`;

  if (await Linking.canOpenURL(appUrl)) {
    await Linking.openURL(appUrl);
  } else {
    await WebBrowser.openBrowserAsync(webUrl);
  }
}

/**
 * PayPal.me universal link — opens the PayPal app if installed, web
 * otherwise. No reliable public app scheme exists.
 */
export async function payWithPayPal(paypalMeHandle: string, amountCents: number) {
  const url = `https://paypal.me/${paypalMeHandle}/${centsToDollarString(amountCents)}USD`;
  await Linking.openURL(url);
}
