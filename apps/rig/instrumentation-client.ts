const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;
if (token) {
  void import('posthog-js').then(({ default: posthog }) =>
    posthog.init(token, {
      api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST,
      ui_host: 'https://us.posthog.com',
      defaults: '2026-01-30',
      autocapture: false,
      disable_session_recording: true,
      capture_exceptions: false,
    }),
  );
}
