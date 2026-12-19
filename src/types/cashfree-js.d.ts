declare module "@cashfreepayments/cashfree-js" {
  export interface CashfreeLoadOptions {
    mode: "sandbox" | "production";
  }

  export interface CashfreeCheckoutOptions {
    paymentSessionId: string;
    redirectTarget?: "_self" | "_blank" | "_modal" | "_top" | HTMLElement;
    returnUrl?: string;
    [key: string]: unknown;
  }

  export interface CashfreeSubscriptionsCheckoutOptions {
    subsSessionId: string;
    redirectTarget?: "_self" | "_blank" | "_modal" | "_top";
    returnUrl?: string;
    [key: string]: unknown;
  }

  export interface CashfreeCheckoutResult {
    error?: {
      message?: string;
      code?: string;
      type?: string;
    };
    redirect?: boolean;
    paymentDetails?: {
      paymentMessage?: string;
      [key: string]: unknown;
    };
  }

  export interface CashfreeInstance {
    checkout: (
      options: CashfreeCheckoutOptions,
    ) => Promise<CashfreeCheckoutResult>;
    subscriptionsCheckout: (
      options: CashfreeSubscriptionsCheckoutOptions,
    ) => Promise<CashfreeCheckoutResult>;
  }

  export function load(
    options: CashfreeLoadOptions,
  ): Promise<CashfreeInstance | null>;
}
