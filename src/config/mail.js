const nodemailer = require('nodemailer');
const config = require('./config');
const logger = require('./logger');

const transport = nodemailer.createTransport(config.email.smtp);

if (config.env !== 'test') {
  transport
    .verify()
    .then(() => logger.info('Email server connection verified successfully.'))
    .catch((error) => {
      logger.warn(
        'Failed to connect to email server. Check SMTP configuration in .env.',
        error.message
      );
    });
}

module.exports = transport;
