export interface EmailSendResult {
  delivered: boolean;
  provider: string;
  previewToken?: string;
  previewUrl?: string;
}

export interface EmailSender {
  sendVerificationEmail(params: {
    to: string;
    displayName: string;
    token: string;
    expiresAt: Date;
  }): Promise<EmailSendResult>;

  sendPasswordResetEmail(params: {
    to: string;
    displayName: string;
    token: string;
    expiresAt: Date;
  }): Promise<EmailSendResult>;
}

export interface ConsoleEmailSenderOptions {
  appBaseUrl?: string;
  isProduction?: boolean;
}

export class ConsoleEmailSender implements EmailSender {
  private readonly appBaseUrl: string;
  private readonly isProduction: boolean;

  constructor(options?: ConsoleEmailSenderOptions) {
    this.appBaseUrl = (
      options?.appBaseUrl ??
      process.env["APP_BASE_URL"] ??
      "http://localhost:3000"
    ).replace(/\/+$/, "");
    this.isProduction = options?.isProduction ?? process.env["NODE_ENV"] === "production";
  }

  async sendVerificationEmail(params: {
    to: string;
    displayName: string;
    token: string;
    expiresAt: Date;
  }): Promise<EmailSendResult> {
    const previewUrl = `${this.appBaseUrl}/verify-email?token=${encodeURIComponent(params.token)}`;
    if (!this.isProduction && process.env["NODE_ENV"] !== "test") {
      console.info(
        `[email:console] Verification email for ${params.to} (${params.displayName}): ${previewUrl} (expires ${params.expiresAt.toISOString()})`,
      );
    }

    if (this.isProduction) {
      return { delivered: true, provider: "console" };
    }

    return {
      delivered: true,
      provider: "console",
      previewToken: params.token,
      previewUrl,
    };
  }

  async sendPasswordResetEmail(params: {
    to: string;
    displayName: string;
    token: string;
    expiresAt: Date;
  }): Promise<EmailSendResult> {
    const previewUrl = `${this.appBaseUrl}/reset-password?token=${encodeURIComponent(params.token)}`;
    if (!this.isProduction && process.env["NODE_ENV"] !== "test") {
      console.info(
        `[email:console] Password reset email for ${params.to} (${params.displayName}): ${previewUrl} (expires ${params.expiresAt.toISOString()})`,
      );
    }

    if (this.isProduction) {
      return { delivered: true, provider: "console" };
    }

    return {
      delivered: true,
      provider: "console",
      previewToken: params.token,
      previewUrl,
    };
  }
}
