
(() => {
  'use strict';

  const config = window.LuneraForms || {};
  const messages = config.messages || {};
  const root = window.Shopify?.routes?.root || '/';

  function trackEvent(eventName, form, extra = {}) {
    window.dataLayer = window.dataLayer || [];

    window.dataLayer.push({
      event: eventName,
      type: form.dataset.formType,
      form_type: form.dataset.formType,
      locale: config.locale || document.documentElement.lang,
      productId: form.dataset.productId || null,
      time: new Date().toISOString(),
      ...extra
    });
  }

  function showMessage(element, message, focus = true) {
    if (!element) return;

    element.textContent = message;
    element.hidden = false;

    if (focus) {
      element.focus();
    }
  }

  function hideMessage(element) {
    if (!element) return;

    element.hidden = true;
    element.textContent = '';
  }

  function getFieldError(field) {
    const id = field.getAttribute('aria-describedby');

    return id ? document.getElementById(id) : null;
  }

  function validateField(field) {
    let message = '';

    const value = field.value.trim();

    const invalidEmail =
      field.type === 'email' &&
      value !== '' &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

    if (field.required && !value) {
      message = messages.required;

    } else if (
      field.validity.typeMismatch ||
      invalidEmail
    ) {
      message = messages.invalidEmail;

    } else if (
      field.validity.rangeUnderflow ||
      field.validity.rangeOverflow ||
      field.validity.stepMismatch ||
      field.validity.badInput
    ) {
      message = messages.invalidQuantity;

    } else if (!field.validity.valid) {
      message = messages.invalidField;
    }

    field.setAttribute(
      'aria-invalid',
      message ? 'true' : 'false'
    );

    const error = getFieldError(field);

    if (error) {
      error.textContent = message || '';
    }

    return !message;
  }

  function setBusy(form, busy) {
    const button = form.querySelector('[data-form-submit]');

    form.setAttribute('aria-busy', String(busy));

    if (!button) return;

    if (busy) {
      button.dataset.originalText = button.textContent.trim();
      button.disabled = true;
      button.textContent = messages.sending;

    } else {
      button.disabled =
        form.dataset.variantAvailable === 'false';

      if (button.dataset.originalText !== undefined) {
        button.textContent = button.dataset.originalText;
        delete button.dataset.originalText;
      }
    }
  }

  async function updateCart() {
    try {
      const response = await fetch(`${root}cart.js`, {
        headers: {
          Accept: 'application/json'
        },
        cache: 'no-store'
      });

      if (!response.ok) {
        throw new Error('Cart refresh failed');
      }

      const cart = await response.json();

      document.querySelectorAll('.cart-count')
        .forEach(counter => {
          counter.textContent = `(${cart.item_count})`;
        });

      document.dispatchEvent(
        new CustomEvent('cart:updated', {
          detail: {
            cart,
            source: 'product-form',
            open: true
          }
        })
      );

    } catch (error) {
      console.warn('Cart refresh failed:', error);
    }
  }

  async function submitProduct(form) {
    const errorBox = form.querySelector('[data-form-error]');
    const successBox = form.querySelector('[data-form-success]');

    const formData = new FormData(form);

    setBusy(form, true);

    try {
      const response = await fetch(`${root}cart/add.js`, {
        method: 'POST',
        headers: {
          Accept: 'application/json'
        },
        body: formData
      });

      const result = await response.json();

      if (!response.ok || result.status >= 400) {
        throw new Error(
          result.description ||
          result.message ||
          messages.submitError
        );
      }

      showMessage(
        successBox,
        messages.productSuccess
      );

      trackEvent('form_success', form);

      await updateCart();

    } catch (error) {
      showMessage(
        errorBox,
        messages.submitError
      );

      console.warn('Product submission failed:', error);

      trackEvent('form_error', form, {
        error_type: 'submission'
      });

    } finally {
      setBusy(form, false);
    }
  }

  function initializeForm(form) {
    if (form.dataset.formsInitialized === 'true') return;

    form.dataset.formsInitialized = 'true';

    const fields = Array.from(
      form.querySelectorAll(
        '.lunera-form-field input, ' +
        '.lunera-form-field textarea, ' +
        '.lunera-form-field select'
      )
    );

    const errorBox = form.querySelector('[data-form-error]');
    const successBox = form.querySelector('[data-form-success]');
    const honeypot = form.querySelector('[data-honeypot]');

    // Accessible JavaScript validation.
    // Native validation remains available without JavaScript.
    form.noValidate = true;

    fields.forEach(field => {
      field.addEventListener('blur', () => {
        validateField(field);
      });

      field.addEventListener('input', () => {
        if (field.getAttribute('aria-invalid') === 'true') {
          validateField(field);
        }
      });

      field.addEventListener('change', () => {
        if (field.getAttribute('aria-invalid') === 'true') {
          validateField(field);
        }
      });
    });

    const serverSuccess = form.querySelector(
      '[data-server-success]'
    );

    const serverError = form.querySelector(
      '[data-server-error]'
    );

    if (serverSuccess) {
      serverSuccess.focus();

      trackEvent('form_success', form);
    }

    if (serverError) {
      serverError.focus();

      trackEvent('form_error', form, {
        error_type: 'server'
      });
    }

    // Hide outdated server messages when the user
    // attempts to submit the form again.
    function clearServerMessages() {
      if (serverError) {
        serverError.hidden = true;
      }

      if (serverSuccess) {
        serverSuccess.hidden = true;
      }
    }

    form.addEventListener('submit', event => {
      if (form.getAttribute('aria-busy') === 'true') {
        event.preventDefault();
        return;
      }

      hideMessage(errorBox);
      hideMessage(successBox);

      clearServerMessages();

      trackEvent('form_submit', form);

      // Honeypot protection.
      if (honeypot && honeypot.value.trim()) {
        event.preventDefault();

        showMessage(errorBox, messages.spamError);

        trackEvent('form_error', form, {
          error_type: 'honeypot'
        });

        return;
      }

      // Validate all enabled form fields.
      const invalidFields = fields.filter(
        field => !field.disabled && !validateField(field)
      );

      if (invalidFields.length) {
        event.preventDefault();

        showMessage(
          errorBox,
          messages.validationError,
          false
        );

        invalidFields[0].focus();

        trackEvent('form_error', form, {
          error_type: 'validation'
        });

        return;
      }

      // Product form: AJAX submission.
      if (form.dataset.formType === 'product') {
        event.preventDefault();

        if (form.dataset.variantAvailable === 'false') {
          showMessage(
            errorBox,
            messages.unavailable
          );

          trackEvent('form_error', form, {
            error_type: 'unavailable_variant'
          });

          return;
        }

        submitProduct(form);
        return;
      }

      // Contact form: preserve Shopify native submission
      // and CAPTCHA protection.
      setBusy(form, true);

      window.setTimeout(() => {
        setBusy(form, false);
      }, 10000);
    });

    window.addEventListener('pageshow', event => {
      if (event.persisted) {
        setBusy(form, false);
      }
    });
  }

  function initializeForms() {
    document.querySelectorAll(
      '.lunera-form[data-form-type]'
    ).forEach(initializeForm);
  }

  if (document.readyState === 'loading') {
    document.addEventListener(
      'DOMContentLoaded',
      initializeForms
    );
  } else {
    initializeForms();
  }

  document.addEventListener(
    'shopify:section:load',
    initializeForms
  );
})();
