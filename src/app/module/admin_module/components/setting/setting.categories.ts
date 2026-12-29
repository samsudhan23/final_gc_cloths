export type SettingsCategoryId =
  | 'general'
  | 'store'
  | 'membership'
  | 'products'
  | 'orders'
  | 'payment'
  | 'shipping'
  | 'notifications'
  | 'users'
  | 'security'
  | 'seo';

export interface SettingsCategory {
  id: SettingsCategoryId;
  group: string;
  label: string;
  icon: string;
  description: string;
  fields: string[];
}

export const SETTINGS_CATEGORIES: SettingsCategory[] = [
  {
    id: 'general',
    group: 'Workspace',
    label: 'General Settings',
    icon: 'pi pi-sliders-h',
    description: 'Brand identity, locale, and support labels used across the admin and storefront.',
    fields: ['storeName', 'storeTagline', 'supportTitle', 'timezone', 'locale']
  },
  {
    id: 'store',
    group: 'Workspace',
    label: 'Store Configuration',
    icon: 'pi pi-shop',
    description: 'Currency, contact details, and store location used by checkout and support.',
    fields: ['currencyCode', 'currencySymbol', 'contactEmail', 'contactPhone', 'supportHours', 'storeAddress', 'storeCity', 'storeCountry']
  },
  {
    id: 'membership',
    group: 'Commerce',
    label: 'Membership & Subscription',
    icon: 'pi pi-id-card',
    description: 'Free trial duration and default membership benefits for new customers.',
    fields: []
  },
  {
    id: 'products',
    group: 'Commerce',
    label: 'Products & Pricing',
    icon: 'pi pi-box',
    description: 'Inventory alerts and wishlist popularity rules used on catalog pages.',
    fields: ['lowStockThreshold', 'trendingWishlistThreshold']
  },
  {
    id: 'orders',
    group: 'Commerce',
    label: 'Orders & Checkout',
    icon: 'pi pi-shopping-bag',
    description: 'Checkout limits and cancellation rules enforced before an order is placed.',
    fields: ['minOrderAmount', 'allowOrderCancellation']
  },
  {
    id: 'payment',
    group: 'Commerce',
    label: 'Payment Settings',
    icon: 'pi pi-credit-card',
    description: 'Enable checkout payment methods. Gateway secrets stay in server environment variables.',
    fields: ['enableCod', 'enableOnline']
  },
  {
    id: 'shipping',
    group: 'Commerce',
    label: 'Shipping & Delivery',
    icon: 'pi pi-truck',
    description: 'Delivery charges, estimated arrival, and free-shipping thresholds.',
    fields: ['deliveryChargePerItem', 'estimatedDeliveryDays', 'freeShippingMinAmount', 'defaultCountry']
  },
  {
    id: 'notifications',
    group: 'Engagement',
    label: 'Notifications',
    icon: 'pi pi-bell',
    description: 'Control OTP emails, storefront chat, and restock request collection.',
    fields: ['otpEmailEnabled', 'chatSupportEnabled', 'restockNotifyEnabled']
  },
  {
    id: 'users',
    group: 'Access',
    label: 'User & Role Management',
    icon: 'pi pi-users',
    description: 'Registration policy for customers. Manage individual accounts from User Management.',
    fields: ['allowRegistration']
  },
  {
    id: 'security',
    group: 'Access',
    label: 'Security Settings',
    icon: 'pi pi-shield',
    description: 'OTP lifetime, password rules, and password-reset token expiry.',
    fields: ['otpExpiryMinutes', 'passwordMinLength', 'resetTokenExpiryMinutes']
  },
  {
    id: 'seo',
    group: 'Presence',
    label: 'SEO & Website Configuration',
    icon: 'pi pi-globe',
    description: 'Browser title and search metadata applied when the storefront loads.',
    fields: ['pageTitle', 'metaDescription', 'metaKeywords']
  }
];

export const SETTINGS_CATEGORY_ALIASES: Record<string, SettingsCategoryId> = {
  membership: 'membership',
  store: 'store',
  general: 'general'
};
