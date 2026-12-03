'use strict';

document.addEventListener('DOMContentLoaded', () => {
  // Accessible skip-to-content navigation
  const skipLink = document.querySelector('.skip-link');
  const mainContent = document.querySelector('#main');

  if (skipLink && mainContent) {
    skipLink.addEventListener('click', () => {
      mainContent.focus();
    });
  }

  // Close expanded elements using Escape
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      document.querySelectorAll('details[open]').forEach((element) => {
        element.open = false;
      });
    }
  });

  // Custom theme initialization
  console.info('Lunera Beauty — Custom theme loaded');
});