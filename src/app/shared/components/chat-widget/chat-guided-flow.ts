export interface ChatQuickReply {
  id: string;
  label: string;
  /** Next flow node id */
  next?: string;
  /** Special action handled by the widget */
  action?: 'agent' | 'main' | 'navigate' | 'restart';
  route?: string;
}

export interface ChatFlowNode {
  id: string;
  message: string;
  options: ChatQuickReply[];
}

/** Airtel-style guided support menu for GC Cloths */
export const CHAT_FLOW: Record<string, ChatFlowNode> = {
  welcome: {
    id: 'welcome',
    message:
      'Hi! Welcome to GC Cloths Support 👋\nHow can I help you today? Please choose an option below.',
    options: [
      { id: 'orders', label: 'Track / manage order', next: 'orders' },
      { id: 'products', label: 'Products & sizing', next: 'products' },
      { id: 'returns', label: 'Returns & exchange', next: 'returns' },
      { id: 'delivery', label: 'Delivery & shipping', next: 'delivery' },
      { id: 'payment', label: 'Payment help', next: 'payment' },
      { id: 'agent', label: 'Talk to a support agent', action: 'agent' }
    ]
  },
  orders: {
    id: 'orders',
    message: 'Sure — what do you need help with for your order?',
    options: [
      { id: 'track', label: 'Track my order', next: 'order_track' },
      { id: 'status', label: 'Order status meaning', next: 'order_status' },
      { id: 'cancel', label: 'Cancel an order', next: 'order_cancel' },
      { id: 'change', label: 'Change address / size', next: 'order_change' },
      { id: 'agent_order', label: 'Connect me to an agent', action: 'agent' },
      { id: 'main', label: '⟵ Main menu', action: 'main' }
    ]
  },
  order_track: {
    id: 'order_track',
    message:
      'To track an order:\n1. Log in and open Profile → My Orders\n2. Or share your Order ID with our agent.\n\nWould you like to open your orders page or talk to an agent?',
    options: [
      { id: 'go_orders', label: 'Open My Orders', action: 'navigate', route: '/user/user-profile' },
      { id: 'agent_track', label: 'Share Order ID with agent', action: 'agent' },
      { id: 'back_orders', label: '⟵ Back', next: 'orders' },
      { id: 'main', label: 'Main menu', action: 'main' }
    ]
  },
  order_status: {
    id: 'order_status',
    message:
      'Order statuses:\n• Placed — we received your order\n• Processing — being packed\n• Shipped — on the way\n• Delivered — completed\n• Cancelled — order was cancelled\n\nNeed help with a specific order?',
    options: [
      { id: 'agent_status', label: 'Talk to an agent', action: 'agent' },
      { id: 'back_orders', label: '⟵ Back', next: 'orders' },
      { id: 'main', label: 'Main menu', action: 'main' }
    ]
  },
  order_cancel: {
    id: 'order_cancel',
    message:
      'Orders can usually be cancelled only before they are shipped. If your order is already shipped, you may request a return after delivery.\n\nI can connect you to an agent to check eligibility.',
    options: [
      { id: 'agent_cancel', label: 'Request cancellation with agent', action: 'agent' },
      { id: 'back_orders', label: '⟵ Back', next: 'orders' },
      { id: 'main', label: 'Main menu', action: 'main' }
    ]
  },
  order_change: {
    id: 'order_change',
    message:
      'Address or size changes are possible only while the order is Placed / Processing. Once shipped, changes are not available.\n\nConnect with an agent and share your Order ID.',
    options: [
      { id: 'agent_change', label: 'Talk to an agent', action: 'agent' },
      { id: 'back_orders', label: '⟵ Back', next: 'orders' },
      { id: 'main', label: 'Main menu', action: 'main' }
    ]
  },
  products: {
    id: 'products',
    message: 'Happy to help with products. What are you looking for?',
    options: [
      { id: 'size', label: 'Size guide', next: 'product_size' },
      { id: 'stock', label: 'Stock / availability', next: 'product_stock' },
      { id: 'browse', label: 'Browse products', action: 'navigate', route: '/user/productlists' },
      { id: 'wishlist', label: 'Open wishlist', action: 'navigate', route: '/user/wishlist' },
      { id: 'agent_prod', label: 'Ask an agent', action: 'agent' },
      { id: 'main', label: '⟵ Main menu', action: 'main' }
    ]
  },
  product_size: {
    id: 'product_size',
    message:
      'Tip: Check the size chart on each product page. If you are between sizes, many customers prefer sizing up for oversized fits.\n\nStill unsure? An agent can recommend a size.',
    options: [
      { id: 'shop', label: 'Browse products', action: 'navigate', route: '/user/productlists' },
      { id: 'agent_size', label: 'Ask an agent for size help', action: 'agent' },
      { id: 'back_prod', label: '⟵ Back', next: 'products' },
      { id: 'main', label: 'Main menu', action: 'main' }
    ]
  },
  product_stock: {
    id: 'product_stock',
    message:
      'Stock is shown per size on the product page. If a size is out of stock, you can use “Notify me” where available, or ask an agent for alternatives.',
    options: [
      { id: 'shop2', label: 'Browse products', action: 'navigate', route: '/user/productlists' },
      { id: 'agent_stock', label: 'Talk to an agent', action: 'agent' },
      { id: 'back_prod', label: '⟵ Back', next: 'products' },
      { id: 'main', label: 'Main menu', action: 'main' }
    ]
  },
  returns: {
    id: 'returns',
    message: 'Returns & exchange — how can we help?',
    options: [
      { id: 'policy', label: 'Return policy', next: 'return_policy' },
      { id: 'start_return', label: 'Start a return / exchange', next: 'return_start' },
      { id: 'refund', label: 'Refund timeline', next: 'return_refund' },
      { id: 'agent_ret', label: 'Talk to an agent', action: 'agent' },
      { id: 'main', label: '⟵ Main menu', action: 'main' }
    ]
  },
  return_policy: {
    id: 'return_policy',
    message:
      'You can review our return policy on the website. Unused items with tags are typically eligible within the policy window.\n\nWant the policy page or an agent?',
    options: [
      { id: 'go_policy', label: 'Open return policy', action: 'navigate', route: '/user/returnpolicy' },
      { id: 'agent_pol', label: 'Talk to an agent', action: 'agent' },
      { id: 'back_ret', label: '⟵ Back', next: 'returns' },
      { id: 'main', label: 'Main menu', action: 'main' }
    ]
  },
  return_start: {
    id: 'return_start',
    message:
      'To start a return or exchange, please share your Order ID with a support agent. They will guide you through the next steps.',
    options: [
      { id: 'agent_start', label: 'Connect to an agent', action: 'agent' },
      { id: 'back_ret', label: '⟵ Back', next: 'returns' },
      { id: 'main', label: 'Main menu', action: 'main' }
    ]
  },
  return_refund: {
    id: 'return_refund',
    message:
      'Refunds are usually processed after we receive and inspect the returned item. Timelines depend on your payment method (COD vs Online).\n\nNeed a status update on a refund?',
    options: [
      { id: 'go_refund', label: 'Open refund policy', action: 'navigate', route: '/user/refundpolicy' },
      { id: 'agent_ref', label: 'Check with an agent', action: 'agent' },
      { id: 'back_ret', label: '⟵ Back', next: 'returns' },
      { id: 'main', label: 'Main menu', action: 'main' }
    ]
  },
  delivery: {
    id: 'delivery',
    message: 'Delivery & shipping options:',
    options: [
      { id: 'time', label: 'Delivery time', next: 'delivery_time' },
      { id: 'delay', label: 'My order is delayed', next: 'delivery_delay' },
      { id: 'cart', label: 'Go to cart / checkout', action: 'navigate', route: '/user/cart' },
      { id: 'agent_del', label: 'Talk to an agent', action: 'agent' },
      { id: 'main', label: '⟵ Main menu', action: 'main' }
    ]
  },
  delivery_time: {
    id: 'delivery_time',
    message:
      'Delivery timelines depend on your location and courier. After shipping, tracking updates appear in My Orders.\n\nNeed help with a delayed shipment?',
    options: [
      { id: 'delay2', label: 'My order is delayed', next: 'delivery_delay' },
      { id: 'agent_time', label: 'Talk to an agent', action: 'agent' },
      { id: 'back_del', label: '⟵ Back', next: 'delivery' },
      { id: 'main', label: 'Main menu', action: 'main' }
    ]
  },
  delivery_delay: {
    id: 'delivery_delay',
    message:
      'Sorry about the delay. Please share your Order ID with an agent so we can check courier status and next steps.',
    options: [
      { id: 'agent_delay', label: 'Connect to an agent', action: 'agent' },
      { id: 'back_del', label: '⟵ Back', next: 'delivery' },
      { id: 'main', label: 'Main menu', action: 'main' }
    ]
  },
  payment: {
    id: 'payment',
    message: 'Payment help — select an option:',
    options: [
      { id: 'cod', label: 'Cash on Delivery (COD)', next: 'pay_cod' },
      { id: 'failed', label: 'Payment failed / deducted', next: 'pay_failed' },
      { id: 'agent_pay', label: 'Talk to an agent', action: 'agent' },
      { id: 'main', label: '⟵ Main menu', action: 'main' }
    ]
  },
  pay_cod: {
    id: 'pay_cod',
    message:
      'COD is available on eligible orders at checkout. Please keep the exact amount ready for the delivery partner.\n\nNeed help placing an order?',
    options: [
      { id: 'go_cart', label: 'Open cart', action: 'navigate', route: '/user/cart' },
      { id: 'agent_cod', label: 'Talk to an agent', action: 'agent' },
      { id: 'back_pay', label: '⟵ Back', next: 'payment' },
      { id: 'main', label: 'Main menu', action: 'main' }
    ]
  },
  pay_failed: {
    id: 'pay_failed',
    message:
      'If payment failed but money was deducted, it is usually reversed by your bank within a few business days. Share Order ID / payment reference with an agent for a faster check.',
    options: [
      { id: 'agent_fail', label: 'Connect to an agent', action: 'agent' },
      { id: 'back_pay', label: '⟵ Back', next: 'payment' },
      { id: 'main', label: 'Main menu', action: 'main' }
    ]
  },
  agent: {
    id: 'agent',
    message:
      'Connecting you to a support agent. Please type your question below — you can also share your Order ID. An agent will reply here.',
    options: [
      { id: 'main_from_agent', label: '⟵ Back to main menu', action: 'main' }
    ]
  }
};

export const CHAT_FLOW_START = 'welcome';
