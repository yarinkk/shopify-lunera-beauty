
(() => {
  const root = window.Shopify?.routes?.root || '/';
  const requests = new WeakMap();

  // Сортування через Section Rendering API
  document.addEventListener('change', async (event) => {
    const select = event.target.closest('[data-featured-sort]');
    if (!select) return;

    const section = select.closest('[data-featured-products]');
    const grid = section.querySelector('[data-featured-grid]');
    const status = section.querySelector('[data-featured-status]');

    requests.get(section)?.abort();

    const controller = new AbortController();
    requests.set(section, controller);

    grid.setAttribute('aria-busy', 'true');
    status.textContent = 'Оновлюємо товари...';

    try {
      const url = new URL(
        section.dataset.collectionUrl,
        window.location.origin
      );

      url.searchParams.set('sort_by', select.value);
      url.searchParams.set(
        'section_id',
        section.dataset.sectionId
      );

      const response = await fetch(url, {
        signal: controller.signal
      });

      if (!response.ok) {
        throw new Error('Помилка завантаження секції');
      }

      const html = await response.text();

      const doc = new DOMParser().parseFromString(
        html,
        'text/html'
      );

      const newGrid = doc.querySelector(
        '[data-featured-grid]'
      );

      if (!newGrid) {
        throw new Error('Секцію не знайдено');
      }

      grid.innerHTML = newGrid.innerHTML;
      status.textContent = '';

    } catch (error) {
      if (error.name !== 'AbortError') {
        status.textContent =
          'Не вдалося оновити товари. Спробуйте ще раз.';
        console.error(error);
      }
    } finally {
      if (requests.get(section) === controller) {
        grid.removeAttribute('aria-busy');
      }
    }
  });

  // Форматування вартості
  function formatMoney(amount, currency) {
    return new Intl.NumberFormat('uk-UA', {
      style: 'currency',
      currency: currency || 'USD'
    }).format(amount / 100);
  }

  // Відображення актуальних даних кошика
  function renderMiniCart(cart, open = false) {
    document.querySelectorAll('.cart-count')
      .forEach(counter => {
        counter.textContent = `(${cart.item_count})`;
      });

    const items = document.getElementById('mini-cart-items');
    const total = document.getElementById('mini-cart-total');
    const miniCart = document.getElementById('mini-cart');

    if (!items || !total || !miniCart) return;

    items.replaceChildren();

    if (!cart.items.length) {
      const empty = document.createElement('p');
      empty.textContent = 'Ваш кошик поки порожній.';
      items.appendChild(empty);
    }

    cart.items.forEach(item => {
      const row = document.createElement('div');
      row.className = 'mini-cart__item';

      if (item.image) {
        const image = document.createElement('img');
        image.src = item.image;
        image.alt = item.product_title;
        image.loading = 'lazy';
        row.appendChild(image);
      }

      const info = document.createElement('div');

      const title = document.createElement('a');
      title.href = item.url;
      title.textContent = item.product_title;

      info.appendChild(title);

      if (
        item.variant_title &&
        item.variant_title !== 'Default Title'
      ) {
        const variant = document.createElement('p');
        variant.textContent = item.variant_title;
        info.appendChild(variant);
      }

      // Додаткові властивості товару з уроку 8
      const properties = item.properties || {};

      Object.entries(properties).forEach(([key, value]) => {
        if (
          value === null ||
          value === undefined ||
          String(value).trim() === '' ||
          key.startsWith('_')
        ) return;

        const property = document.createElement('p');

        let label = key;

        if (key === 'Reason') {
          label = 'Причина покупки';
        }

        if (key === 'Preferred contact') {
          label = "Бажаний спосіб зв'язку";
        }

        property.textContent = `${label}: ${value}`;
        property.className = 'mini-cart__property';

        info.appendChild(property);
      });

      const quantity = document.createElement('p');
      quantity.textContent = `Кількість: ${item.quantity}`;

      const price = document.createElement('strong');

      price.textContent = formatMoney(
        item.final_line_price,
        cart.currency
      );

      info.append(quantity, price);
      row.appendChild(info);
      items.appendChild(row);
    });

    total.textContent = formatMoney(
      cart.total_price,
      cart.currency
    );

    if (open) {
      miniCart.hidden = false;

      document.getElementById('cart-link')
        ?.setAttribute('aria-expanded', 'true');
    }
  }

  // Завантаження актуального кошика
  async function updateMiniCart(open = false) {
    const response = await fetch(`${root}cart.js`, {
      headers: {
        Accept: 'application/json'
      },
      cache: 'no-store'
    });

    if (!response.ok) {
      throw new Error('Не вдалося оновити кошик');
    }

    const cart = await response.json();

    renderMiniCart(cart, open);
  }

  // Синхронізація з формою товару з уроку 8
  document.addEventListener('cart:updated', event => {
    const cart = event.detail?.cart;
    const open = event.detail?.open === true;

    if (cart) {
      renderMiniCart(cart, open);
    } else {
      updateMiniCart(open).catch(error => {
        console.error(error);
      });
    }
  });

  function closeMiniCart() {
    const miniCart = document.getElementById('mini-cart');

    if (miniCart) {
      miniCart.hidden = true;
    }

    document.getElementById('cart-link')
      ?.setAttribute('aria-expanded', 'false');
  }

  // Швидке додавання товару через Fetch API
  document.addEventListener('click', async event => {
    const button = event.target.closest('[data-featured-add]');

    if (button) {
      const section = button.closest('[data-featured-products]');
      const status = section.querySelector('[data-featured-status]');
      const originalText = button.textContent;

      button.disabled = true;
      button.textContent = 'Додаємо...';

      let added = false;

      try {
        const response = await fetch(`${root}cart/add.js`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
          },
          body: JSON.stringify({
            items: [{
              id: Number(button.dataset.variantId),
              quantity: 1
            }]
          })
        });

        const result = await response.json();

        if (!response.ok) {
          throw new Error(
            result.description || 'Помилка додавання'
          );
        }

        added = true;

        button.textContent = 'Додано ✓';
        status.textContent = 'Товар додано до кошика.';

        await updateMiniCart(true);

      } catch (error) {
        status.textContent = added
          ? 'Товар додано, але не вдалося оновити міні-кошик.'
          : 'Не вдалося додати товар. Спробуйте ще раз.';

        console.error(error);

      } finally {
        setTimeout(() => {
          button.textContent = originalText;
          button.disabled = false;
        }, 1000);
      }

      return;
    }

    // Відкриття кошика через шапку
    if (event.target.closest('#cart-link')) {
      if (
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        event.altKey
      ) return;

      event.preventDefault();

      const miniCart = document.getElementById('mini-cart');

      if (miniCart && !miniCart.hidden) {
        closeMiniCart();
      } else {
        try {
          await updateMiniCart(true);
        } catch (error) {
          window.location.href = `${root}cart`;
        }
      }

      return;
    }

    // Закриття міні-кошика
    if (event.target.closest('#mini-cart-close')) {
      closeMiniCart();
      return;
    }

    if (!event.target.closest('#mini-cart')) {
      closeMiniCart();
    }
  });

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      closeMiniCart();
    }
  });
})();
