import axios from 'axios';
import { Logger } from '@nestjs/common';

const logger = new Logger('EmailService');

export interface SendEmailPayload {
  to: string;
  subject?: string;
  body?: string;
}

export const sendEmail = async ({
  to,
  subject,
  body,
}: SendEmailPayload): Promise<void> => {
  const url = process.env.EMAIL_WEBHOOK_URL;
  if (!url) {
    logger.warn(
      'Skipping email send: EMAIL_WEBHOOK_URL is not configured in .env.',
    );
    return;
  }
  if (!to) {
    logger.warn('Skipping email send: recipient "to" is empty.');
    return;
  }
  try {
    await axios.post(
      url,
      {
        to,
        subject: subject || 'Thông báo từ DK Request',
        body: body || 'Đây là email thông báo từ DK Request',
      },
      {
        headers: {
          'Content-Type': 'application/json',
        },
        timeout: 10000,
      },
    );
    logger.log(`Email sent successfully to: ${to}`);
  } catch (error: any) {
    logger.error(
      `Error sending email: ${error.response?.data || error.message}`,
    );
  }
};
