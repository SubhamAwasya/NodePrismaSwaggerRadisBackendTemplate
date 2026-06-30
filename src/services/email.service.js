const { emailQueue } = require('./queue.service');
const transport = require('../config/mail');
const config = require('../config/config');
const logger = require('../config/logger');

/**
 * Push an email task onto the BullMQ background processing queue.
 */
const sendEmail = async (to, subject, text, html) => {
  if (config.redis.useRedis && emailQueue) {
    try {
      await emailQueue.add('sendEmailJob', { to, subject, text, html });
      logger.info(`Email job queued: to=${to}, subject="${subject}"`);
      return;
    } catch (error) {
      logger.error('Failed to queue email job, falling back to direct SMTP:', error);
    }
  }
  
  // Direct send fallback (runs synchronously on the main thread if Redis is disabled)
  try {
    await sendEmailDirect(to, subject, text, html);
  } catch (error) {
    logger.error(`Failed to send email directly to ${to} (check SMTP credentials):`, error);
  }
};

/**
 * Send an email immediately via SMTP. This is invoked by the background worker.
 */
const sendEmailDirect = async (to, subject, text, html) => {
  const mailOptions = {
    from: config.email.from,
    to,
    subject,
    text,
    html,
  };
  await transport.sendMail(mailOptions);
  logger.info(`Email sent successfully: to=${to}, subject="${subject}"`);
};

/**
 * Enqueue a welcome email for new users.
 */
const sendWelcomeEmail = async (to, name) => {
  const subject = 'Welcome to Our Service!';
  const text = `Hello ${name || 'User'},\n\nThank you for registering. Your account has been successfully created.`;
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 5px;">
      <h2 style="color: #333333;">Welcome to Our Service, ${name || 'User'}!</h2>
      <p style="color: #666666; line-height: 1.5;">Thank you for registering with us. We are excited to have you on board.</p>
      <p style="color: #666666; line-height: 1.5;">If you have any questions, feel free to reply to this email.</p>
      <hr style="border: 0; border-top: 1px solid #eeeeee; margin: 20px 0;">
      <p style="color: #999999; font-size: 12px;">This is an automated email, please do not reply directly.</p>
    </div>
  `;
  await sendEmail(to, subject, text, html);
};

module.exports = {
  sendEmail,
  sendEmailDirect,
  sendWelcomeEmail,
};
