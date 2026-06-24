const sendSecurityAlertEmail = async ({ to, subject, message }) => {
  if (!to) {
    return;
  }

  // Placeholder mailer to keep implementation dependency-free.
  // Integrate SMTP provider here if needed.
  console.log('[SECURITY_ALERT_EMAIL]', {
    to,
    subject,
    message
  });
};

module.exports = {
  sendSecurityAlertEmail
};
