import { useEffect } from 'react';
import { router } from 'expo-router';

/**
 * Where the payment page's `tgcshop://checkout/done` link lands. Checkout reads the result itself,
 * so go straight back to it. After an app restart there is nothing underneath: show the orders
 * (the server places a paid order even if the app never reports back).
 */
export default function PaymentReturn() {
  useEffect(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/orders');
  }, []);
  return null;
}
