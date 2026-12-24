import emailjs from '@emailjs/browser';

// Set these three in .env (see .env.example). They are public by design:
// EmailJS identifies your account with them from the browser.
const SERVICE_ID = import.meta.env.VITE_EMAILJS_SERVICE_ID;
const TEMPLATE_ID = import.meta.env.VITE_EMAILJS_TEMPLATE_ID;
const PUBLIC_KEY = import.meta.env.VITE_EMAILJS_PUBLIC_KEY;

const FALLBACK_EMAIL = 'uttamwebsolution@gmail.com';

export function initContact() {
  const form = document.querySelector('[data-contact]');
  if (!form) return;

  const status = form.querySelector('[data-status]');
  const button = form.querySelector('button[type="submit"]');
  const idleLabel = button.textContent;

  const say = (html) => {
    status.innerHTML = html;
  };
  const mailLink = `<a href="mailto:${FALLBACK_EMAIL}">${FALLBACK_EMAIL}</a>`;

  form.addEventListener('input', (e) => e.target.removeAttribute?.('aria-invalid'));

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    // Bots fill hidden fields. People don't see this one.
    if (form.elements.company.value) return;

    const invalid = [...form.querySelectorAll('[required]')].filter((f) => !f.checkValidity());
    form.querySelectorAll('[aria-invalid]').forEach((f) => f.removeAttribute('aria-invalid'));
    if (invalid.length) {
      invalid.forEach((f) => f.setAttribute('aria-invalid', 'true'));
      invalid[0].focus();
      say(
        invalid[0].type === 'email' && invalid[0].value
          ? 'That email address looks incomplete. Check it and send again.'
          : 'Add your name, email and a message, then send again.',
      );
      return;
    }

    if (!SERVICE_ID || !TEMPLATE_ID || !PUBLIC_KEY) {
      say(`The form isn't connected yet. Email ${mailLink} instead.`);
      return;
    }

    button.disabled = true;
    button.textContent = 'Sending…';
    say('');

    try {
      await emailjs.sendForm(SERVICE_ID, TEMPLATE_ID, form, { publicKey: PUBLIC_KEY });
      form.reset();
      say('Message sent. I usually reply within a day.');
    } catch (err) {
      console.error('EmailJS error:', err);
      say(`The message didn't send. Try again, or email ${mailLink}.`);
    } finally {
      button.disabled = false;
      button.textContent = idleLabel;
    }
  });
}
