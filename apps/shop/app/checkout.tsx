import { LIVE } from '../src/api';
import DemoCheckout from '../src/demo/DemoCheckout';
import LiveCheckout from '../src/live/LiveCheckout';

export default LIVE ? LiveCheckout : DemoCheckout;
